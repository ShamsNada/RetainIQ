from flask import Flask, request, jsonify
from flask_cors import CORS
import joblib
import pandas as pd
import numpy as np
import os
from datetime import datetime

app = Flask(__name__)
CORS(app)

# Load trained models
MODEL_PATH = 'models/'

try:
    churn_model = joblib.load(os.path.join(MODEL_PATH, 'churn_model.pkl'))
    credit_card_model = joblib.load(os.path.join(MODEL_PATH, 'credit_card_model.pkl'))
    loan_model = joblib.load(os.path.join(MODEL_PATH, 'loan_model.pkl'))
    scaler = joblib.load(os.path.join(MODEL_PATH, 'scaler.pkl'))
    
    # Print model info for debugging
    print("✅ All models loaded successfully!")
    print(f"Churn model expects {churn_model.n_features_in_} features")
    print(f"Credit card model expects {credit_card_model.n_features_in_} features")
    print(f"Loan model expects {loan_model.n_features_in_} features")
    print(f"Scaler expects {scaler.n_features_in_} features")
        
except FileNotFoundError as e:
    print(f"⚠️ Model files not found: {e}")
    print("Please train models first using train_models.py")

@app.route('/')
def home():
    """Home endpoint"""
    return jsonify({
        'message': 'Financial Recommendation System API',
        'version': '1.0',
        'endpoints': {
            '/predict': 'POST - Get recommendation for a customer',
            '/health': 'GET - Check API health',
            '/model-info': 'GET - Get model information'
        }
    })

@app.route('/health')
def health():
    """Health check endpoint"""
    return jsonify({
        'status': 'healthy',
        'timestamp': datetime.now().isoformat(),
        'models_loaded': True
    })

@app.route('/model-info')
def model_info():
    """Get information about loaded models"""
    return jsonify({
        'churn_model': {
            'type': type(churn_model).__name__,
            'n_features': churn_model.n_features_in_
        },
        'credit_card_model': {
            'type': type(credit_card_model).__name__,
            'n_features': credit_card_model.n_features_in_
        },
        'loan_model': {
            'type': type(loan_model).__name__,
            'n_features': loan_model.n_features_in_
        }
    })

@app.route('/predict', methods=['POST'])
def predict():
    """Main prediction endpoint"""
    try:
        data = request.get_json()
        
        if not data:
            return jsonify({'error': 'No data provided'}), 400
        
        customer_id = data.get('customer_id', 'Unknown')
        
        # Prepare data for churn model
        churn_data = prepare_churn_data(data)
        
        # Stage 1: Churn Risk Assessment
        churn_prob = churn_model.predict_proba(churn_data)[0][1]
        churn_risk = "High" if churn_prob > 0.5 else "Low"
        
        result = {
            'customer_id': customer_id,
            'timestamp': datetime.now().isoformat(),
            'churn_assessment': {
                'risk_level': churn_risk,
                'probability': round(float(churn_prob), 3),
                'status': 'completed'
            }
        }
        
        # Only proceed if churn risk is LOW
        if churn_risk == "Low":
            # Stage 2: Credit Card Approval
            credit_data = prepare_credit_card_data(data)
            cc_prob = credit_card_model.predict_proba(credit_data)[0][0]  # 0 = Approve
            cc_approved = cc_prob > 0.5
            
            result['credit_card_assessment'] = {
                'approved': bool(cc_approved),
                'probability': round(float(cc_prob), 3),
                'recommended_limit': calculate_credit_limit(data, cc_prob) if cc_approved else 0
            }
            
            # Stage 3: Loan Approval
            loan_data = prepare_loan_data(data)
            loan_prob = loan_model.predict_proba(loan_data)[0][1]  # 1 = Approved
            loan_approved = loan_prob > 0.5
            
            result['loan_assessment'] = {
                'approved': bool(loan_approved),
                'probability': round(float(loan_prob), 3),
                'max_loan_amount': calculate_max_loan(data, loan_prob) if loan_approved else 0,
                'interest_rate': calculate_interest_rate(data, loan_prob) if loan_approved else 0
            }
            
            result['recommendation'] = generate_recommendation(cc_approved, loan_approved, cc_prob, loan_prob)
            
        else:
            result['credit_card_assessment'] = {
                'approved': False,
                'probability': 0.0,
                'message': 'High churn risk - not eligible'
            }
            result['loan_assessment'] = {
                'approved': False,
                'probability': 0.0,
                'message': 'High churn risk - not eligible'
            }
            result['recommendation'] = {
                'products': [],
                'message': 'High churn risk detected. Focus on retention strategies.',
                'retention_suggestions': [
                    'Improve customer engagement',
                    'Offer loyalty benefits',
                    'Provide personalized services'
                ]
            }
        
        return jsonify(result), 200
        
    except Exception as e:
        import traceback
        error_trace = traceback.format_exc()
        print(f"Error: {error_trace}")
        return jsonify({
            'error': str(e),
            'message': 'An error occurred during prediction',
            'trace': error_trace
        }), 500

def prepare_churn_data(data):
    """Prepare data for churn model - matches Churn_data.csv structure"""
    
    # Create dataframe with exact feature names from the scaler
    df = pd.DataFrame({
        'CreditScore': [data.get('credit_score', 650)],
        'Age': [data.get('age', 35)],
        'Tenure': [data.get('tenure', 5)],
        'Balance': [data.get('balance', 100000)],
        'NumOfProducts': [data.get('num_products', 2)],
        'HasCrCard': [data.get('has_credit_card', 1)],
        'IsActiveMember': [data.get('is_active_member', 1)],
        'EstimatedSalary': [data.get('estimated_salary', 50000)],
        'Geography_Germany': [0],  # Default to France (all 0)
        'Geography_Spain': [0],
        'Gender_Male': [1]  # Default to Male
    })
    
    # Ensure correct column order
    feature_order = ['CreditScore', 'Age', 'Tenure', 'Balance', 'NumOfProducts', 
                     'HasCrCard', 'IsActiveMember', 'EstimatedSalary', 
                     'Geography_Germany', 'Geography_Spain', 'Gender_Male']
    
    df = df[feature_order]
    
    # Scale using the saved scaler
    scaled_data = scaler.transform(df)
    
    return scaled_data

def prepare_credit_card_data(data):
    """Prepare data for credit card model with feature engineering"""
    age = data.get('age', 35)
    income = data.get('income', 50000)
    children = data.get('num_dependents', 0)
    fam_members = children + 2  # Assume 2 adults
    employment_years = data.get('tenure', 5)
    
    # Feature engineering
    income_per_age = income / age if age > 0 else 0
    income_per_person = income / fam_members if fam_members > 0 else 0
    assets_score = (data.get('assets_value', 0) / 100000) * 10  # Normalized score
    
    # Create dataframe with engineered features
    df = pd.DataFrame({
        'AGE_YEARS': [age],
        'AMT_INCOME_TOTAL': [income],
        'CNT_CHILDREN': [children],
        'CNT_FAM_MEMBERS': [fam_members],
        'EMPLOYMENT_YEARS': [employment_years],
        'INCOME_PER_AGE': [income_per_age],
        'INCOME_PER_PERSON': [income_per_person],
        'ASSETS_SCORE': [assets_score],
        'CODE_GENDER_ENCODED': [1],  # Default male
        'NAME_INCOME_TYPE_ENCODED': [data.get('employment_status', 1)],
        'NAME_EDUCATION_TYPE_ENCODED': [2]  # Default value
    })
    
    return df.values

def prepare_loan_data(data):
    """Prepare data for loan model - matches loan_data.csv structure"""
    # After removing loan_id and encoding, the model expects:
    # [' no_of_dependents', ' income_annum', ' loan_amount', ' loan_term', 
    #  ' cibil_score', ' residential_assets_value', ' commercial_assets_value', 
    #  ' luxury_assets_value', ' bank_asset_value', ' education_ Not Graduate', 
    #  ' self_employed_ Yes']
    
    df = pd.DataFrame({
        ' no_of_dependents': [data.get('num_dependents', 0)],
        ' income_annum': [data.get('income', 50000)],
        ' loan_amount': [data.get('loan_amount', 200000)],
        ' loan_term': [data.get('loan_term', 12)],
        ' cibil_score': [data.get('cibil_score', data.get('credit_score', 700))],
        ' residential_assets_value': [data.get('assets_value', 500000)],
        ' commercial_assets_value': [0],
        ' luxury_assets_value': [0],
        ' bank_asset_value': [data.get('balance', 100000)],
        ' education_ Not Graduate': [0],  # Default: Graduate
        ' self_employed_ Yes': [0]  # Default: Not self-employed
    })
    
    # Ensure correct column order (11 features without loan_id)
    feature_order = [' no_of_dependents', ' income_annum', ' loan_amount', 
                     ' loan_term', ' cibil_score', ' residential_assets_value', 
                     ' commercial_assets_value', ' luxury_assets_value', 
                     ' bank_asset_value', ' education_ Not Graduate', 
                     ' self_employed_ Yes']
    
    df = df[feature_order]
    
    return df.values

def calculate_credit_limit(data, probability):
    """Calculate recommended credit card limit"""
    base_limit = data.get('income', 0) * 0.3
    risk_factor = probability
    return int(base_limit * risk_factor)

def calculate_max_loan(data, probability):
    """Calculate maximum loan amount"""
    income = data.get('income', 0)
    assets = data.get('assets_value', 0)
    base_amount = (income * 5) + (assets * 0.7)
    risk_factor = probability
    return int(base_amount * risk_factor)

def calculate_interest_rate(data, probability):
    """Calculate personalized interest rate"""
    base_rate = 8.5
    credit_score = data.get('cibil_score', data.get('credit_score', 650))
    
    if credit_score > 750:
        score_adjustment = -1.5
    elif credit_score > 700:
        score_adjustment = -0.5
    elif credit_score < 650:
        score_adjustment = 2.0
    else:
        score_adjustment = 0.5
    
    prob_adjustment = (1 - probability) * 2
    final_rate = base_rate + score_adjustment + prob_adjustment
    return round(max(6.5, min(15.0, final_rate)), 2)

def generate_recommendation(cc_approved, loan_approved, cc_prob, loan_prob):
    """Generate final recommendation"""
    products = []
    
    if cc_approved:
        products.append({
            'type': 'Credit Card',
            'confidence': round(float(cc_prob), 3),
            'priority': 'High' if cc_prob > 0.7 else 'Medium'
        })
    
    if loan_approved:
        products.append({
            'type': 'Loan',
            'confidence': round(float(loan_prob), 3),
            'priority': 'High' if loan_prob > 0.7 else 'Medium'
        })
    
    if cc_approved and loan_approved:
        message = "Congratulations! You're eligible for both Credit Card and Loan."
        suggestion = "Consider starting with the product that has higher confidence score."
    elif cc_approved:
        message = "You're approved for a Credit Card!"
        suggestion = "Build your credit history before applying for a loan."
    elif loan_approved:
        message = "You're approved for a Loan!"
        suggestion = "Consider getting a credit card to improve your credit profile."
    else:
        message = "Currently not eligible for any products."
        suggestion = "Work on improving your credit score and financial stability."
    
    return {
        'products': products,
        'message': message,
        'suggestion': suggestion
    }

if __name__ == '__main__':
    os.makedirs('models', exist_ok=True)
    
    print("=" * 60)
    print("Financial Recommendation System API")
    print("=" * 60)
    print("Starting Flask server...")
    print("API will be available at: http://localhost:5000")
    print("=" * 60)
    
    app.run(debug=True, host='0.0.0.0', port=5000)