"""
Model Training Script - UPDATED
Train all three models and save them with proper feature names
"""

import pandas as pd
import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler
from sklearn.ensemble import RandomForestClassifier, GradientBoostingClassifier
from sklearn.metrics import classification_report, confusion_matrix, roc_auc_score, accuracy_score
import joblib
import os
import warnings
warnings.filterwarnings('ignore')

class ModelTrainer:
    def __init__(self):
        self.models_dir = 'models/'
        self.data_dir = 'data/'
        os.makedirs(self.models_dir, exist_ok=True)
        
    def train_churn_model(self):
        print("\n" + "="*60)
        print("TRAINING CHURN PREDICTION MODEL (REAL DATA)")
        print("="*60)

        print("Loading churn dataset...")
        df = pd.read_csv(f'{self.data_dir}Churn_data.csv')

        # Drop useless columns
        df.drop(columns=['RowNumber', 'CustomerId', 'Surname'], inplace=True)

        # Separate features and target
        X = df.drop(columns=['Exited'])
        y = df['Exited']

        # Encode categorical variables
        X = pd.get_dummies(X, drop_first=True)
        
        print(f"\nFeatures after encoding: {list(X.columns)}")
        print(f"Number of features: {len(X.columns)}")

        # Train-test split
        X_train, X_test, y_train, y_test = train_test_split(
            X, y, test_size=0.2, random_state=42, stratify=y
        )

        # Scale features
        scaler = StandardScaler()
        X_train_scaled = scaler.fit_transform(X_train)
        X_test_scaled = scaler.transform(X_test)
        
        # IMPORTANT: Save feature names with the scaler
        scaler.feature_names_in_ = X_train.columns.tolist()
        print(f"\nSaved feature names in scaler: {scaler.feature_names_in_}")

        # Train model
        print("\nTraining Random Forest Classifier...")
        model = RandomForestClassifier(
            n_estimators=200,
            max_depth=10,
            class_weight='balanced',
            random_state=42,
            n_jobs=-1
        )
        model.fit(X_train_scaled, y_train)

        # Evaluate
        y_pred = model.predict(X_test_scaled)

        print("\nModel Performance:")
        print(f"Accuracy: {accuracy_score(y_test, y_pred):.4f}")
        print("\nClassification Report:")
        print(classification_report(y_test, y_pred))

        # Save model and scaler
        joblib.dump(model, f'{self.models_dir}churn_model.pkl')
        joblib.dump(scaler, f'{self.models_dir}scaler.pkl')

        print("✅ Real-data churn model trained and saved")
        print(f"   Features: {len(scaler.feature_names_in_)}")

        return model, scaler
    
    def train_credit_card_model(self):
        """Train credit card approval model"""
        print("\n" + "="*60)
        print("TRAINING CREDIT CARD APPROVAL MODEL")
        print("="*60)
    
        print("Loading processed credit card dataset...")
        df = pd.read_csv(f'{self.data_dir}credit_card_data_processed.csv')
    
        # Select features
        feature_cols = [
            'AGE_YEARS',
            'AMT_INCOME_TOTAL',
            'CNT_CHILDREN',
            'CNT_FAM_MEMBERS',
            'EMPLOYMENT_YEARS',
            'INCOME_PER_AGE',
            'INCOME_PER_PERSON',
            'ASSETS_SCORE',
            'CODE_GENDER_ENCODED',
            'NAME_INCOME_TYPE_ENCODED',
            'NAME_EDUCATION_TYPE_ENCODED'
        ]
    
        X = df[feature_cols]
        y = df['TARGET']  # 0 = Approve, 1 = Reject
        
        print(f"\nFeatures: {list(X.columns)}")
        print(f"Number of features: {len(X.columns)}")
        
        # Split data
        X_train, X_test, y_train, y_test = train_test_split(
            X, y, test_size=0.2, random_state=42
        )
        
        # Train model
        print("\nTraining Gradient Boosting Classifier...")
        model = GradientBoostingClassifier(
            n_estimators=100,
            learning_rate=0.1,
            max_depth=5,
            random_state=42
        )
        model.fit(X_train, y_train)
        
        # Evaluate
        y_pred = model.predict(X_test)
        accuracy = accuracy_score(y_test, y_pred)
        
        print(f"\nModel Performance:")
        print(f"Accuracy: {accuracy:.4f}")
        print(f"\nClassification Report:")
        print(classification_report(y_test, y_pred))
        
        # Save model
        joblib.dump(model, f'{self.models_dir}credit_card_model.pkl')
        print(f"✅ Credit card model saved")
        print(f"   Features: {model.n_features_in_}")
        
        return model
    
    def train_loan_model(self):
        print("\n" + "="*60)
        print("TRAINING LOAN APPROVAL MODEL (REAL DATA)")
        print("="*60)

        print("Loading loan dataset...")
        df = pd.read_csv(f'{self.data_dir}loan_data.csv')

        # Drop loan_id - it's not a real feature!
        if 'loan_id' in df.columns:
            df = df.drop(columns=['loan_id'])
            print("✓ Dropped loan_id column")

        # Separate features and target
        X = df.drop(columns=[' loan_status'])
        y = df[' loan_status']

        # Encode categorical columns if any
        X = pd.get_dummies(X, drop_first=True)
        
        print(f"\nFeatures after encoding: {list(X.columns)}")
        print(f"Number of features: {len(X.columns)}")

        # Handle missing values
        X = X.fillna(X.median(numeric_only=True))

        # Train-test split
        X_train, X_test, y_train, y_test = train_test_split(
            X, y, test_size=0.2, random_state=42, stratify=y
        )

        # Train model
        print("\nTraining Random Forest Classifier...")
        model = RandomForestClassifier(
            n_estimators=200,
            max_depth=15,
            class_weight='balanced',
            random_state=42,
            n_jobs=-1
        )
        model.fit(X_train, y_train)

        # Evaluate
        y_pred = model.predict(X_test)

        print("\nModel Performance:")
        print(f"Accuracy: {accuracy_score(y_test, y_pred):.4f}")
        print("\nClassification Report:")
        print(classification_report(y_test, y_pred))

        # Save model
        joblib.dump(model, f'{self.models_dir}loan_model.pkl')
        print("✅ Loan approval model trained and saved")
        print(f"   Features: {model.n_features_in_}")

        return model

    
    def train_all_models(self):
        """Train all three models"""
        print("\n" + "="*60)
        print("FINANCIAL RECOMMENDATION SYSTEM - MODEL TRAINING")
        print("="*60)
        
        # Train all models
        churn_model, scaler = self.train_churn_model()
        credit_card_model = self.train_credit_card_model()
        loan_model = self.train_loan_model()
        
        print("\n" + "="*60)
        print("✅ ALL MODELS TRAINED SUCCESSFULLY!")
        print("="*60)
        print(f"\nModels saved in: {self.models_dir}")
        print("Files created:")
        print("  - churn_model.pkl")
        print("  - credit_card_model.pkl")
        print("  - loan_model.pkl")
        print("  - scaler.pkl (with feature names)")
        print("\nYou can now start the Flask API!")
        print("Run: python app.py")
        print("="*60)

def main():
    """Main function"""
    trainer = ModelTrainer()
    trainer.train_all_models()

if __name__ == '__main__':
    main()