"""
Data Preprocessing Script
Merges and prepares credit card data for model training
Run this BEFORE training the models

Usage:
    python preprocess_data.py
"""

import pandas as pd
import numpy as np
from sklearn.preprocessing import LabelEncoder
import os

class CreditCardDataPreprocessor:
    """
    Preprocesses credit card application and credit history data
    """
    
    def __init__(self, data_dir='data/'):
        self.data_dir = data_dir
        self.application_file = os.path.join(data_dir, 'application_record.csv')
        self.credit_file = os.path.join(data_dir, 'credit_record.csv')
        self.output_file = os.path.join(data_dir, 'credit_card_data_processed.csv')
        
    def load_data(self):
        """Load both CSV files"""
        print("=" * 60)
        print("LOADING DATA")
        print("=" * 60)
        
        # Load application data
        print(f"Loading {self.application_file}...")
        self.application = pd.read_csv(self.application_file)
        print(f"✓ Loaded {len(self.application)} application records")
        print(f"  Columns: {list(self.application.columns)}")
        
        # Load credit history
        print(f"\nLoading {self.credit_file}...")
        self.credit = pd.read_csv(self.credit_file)
        print(f"✓ Loaded {len(self.credit)} credit records")
        print(f"  Columns: {list(self.credit.columns)}")
        
        return self.application, self.credit
    
    def create_target_variable(self):
        """
        Create target variable from credit history
        Target = 1 (High Risk/Reject) if customer has bad payment history
        Target = 0 (Low Risk/Approve) if customer has good payment history
        """
        print("\n" + "=" * 60)
        print("CREATING TARGET VARIABLE")
        print("=" * 60)
        
        def determine_approval(group):
            """
            Determine if customer should be approved based on payment history
            
            Payment Status Codes:
            - 0: 1-29 days past due
            - 1: 30-59 days past due
            - 2: 60-89 days past due
            - 3: 90-119 days past due
            - 4: 120-149 days past due
            - 5: 150+ days past due
            - C: Paid off that month
            - X: No loan for that month
            """
            # Get recent history (last 12 months)
            recent = group[group['MONTHS_BALANCE'] >= -12]
            
            if len(recent) == 0:
                # No recent history - moderate risk
                return 0.5
            
            # Count serious delinquencies (60+ days overdue)
            serious_delinq = recent[recent['STATUS'].isin(['2', '3', '4', '5'])].shape[0]
            
            # Count any delinquencies (30+ days overdue)
            any_delinq = recent[recent['STATUS'].isin(['1', '2', '3', '4', '5'])].shape[0]
            
            # Decision logic
            if serious_delinq >= 2:
                return 1  # High risk - Reject
            elif serious_delinq == 1 and any_delinq >= 3:
                return 1  # High risk - Reject
            elif any_delinq >= 4:
                return 1  # High risk - Reject
            else:
                return 0  # Low risk - Approve
        
        # Apply to each customer
        print("Analyzing payment history for each customer...")
        credit_target = self.credit.groupby('ID').apply(determine_approval).reset_index()
        credit_target.columns = ['ID', 'TARGET']
        
        # Convert 0.5 (no history) to 0 (approve with caution)
        credit_target['TARGET'] = credit_target['TARGET'].apply(lambda x: 0 if x == 0.5 else x)
        
        print(f"✓ Target variable created for {len(credit_target)} customers")
        print(f"\nTarget Distribution:")
        print(f"  Approve (0): {(credit_target['TARGET'] == 0).sum()} ({(credit_target['TARGET'] == 0).sum() / len(credit_target) * 100:.1f}%)")
        print(f"  Reject (1):  {(credit_target['TARGET'] == 1).sum()} ({(credit_target['TARGET'] == 1).sum() / len(credit_target) * 100:.1f}%)")
        
        self.credit_target = credit_target
        return credit_target
    
    def merge_data(self):
        """Merge application data with credit target"""
        print("\n" + "=" * 60)
        print("MERGING DATA")
        print("=" * 60)
        
        print("Merging application data with credit targets...")
        self.data = self.application.merge(self.credit_target, on='ID', how='inner')
        
        print(f"✓ Merged dataset created")
        print(f"  Total records: {len(self.data)}")
        print(f"  Total features: {len(self.data.columns)}")
        
        return self.data
    
    def feature_engineering(self):
        """Create new features from existing data"""
        print("\n" + "=" * 60)
        print("FEATURE ENGINEERING")
        print("=" * 60)
        
        # Convert age from days to years
        self.data['AGE_YEARS'] = (-self.data['DAYS_BIRTH'] // 365).astype(int)
        print("✓ Created AGE_YEARS from DAYS_BIRTH")
        
        # Convert employment from days to years
        # Handle negative values (unemployed or strange data)
        self.data['EMPLOYMENT_YEARS'] = self.data['DAYS_EMPLOYED'].apply(
            lambda x: (-x // 365) if x < 0 else 0
        ).astype(int)
        print("✓ Created EMPLOYMENT_YEARS from DAYS_EMPLOYED")
        
        # Income per year of age
        self.data['INCOME_PER_AGE'] = (
            self.data['AMT_INCOME_TOTAL'] / self.data['AGE_YEARS']
        ).round(2)
        print("✓ Created INCOME_PER_AGE")
        
        # Income per family member
        self.data['INCOME_PER_PERSON'] = (
            self.data['AMT_INCOME_TOTAL'] / self.data['CNT_FAM_MEMBERS']
        ).round(2)
        print("✓ Created INCOME_PER_PERSON")
        
        # Has any contact
        self.data['HAS_CONTACT'] = (
            (self.data['FLAG_MOBIL'] == 1) | 
            (self.data['FLAG_WORK_PHONE'] == 1) | 
            (self.data['FLAG_PHONE'] == 1) | 
            (self.data['FLAG_EMAIL'] == 1)
        ).astype(int)
        print("✓ Created HAS_CONTACT")
        
        # Assets score (owns car + owns realty)
        self.data['ASSETS_SCORE'] = (
            self.data['FLAG_OWN_CAR'].map({'Y': 1, 'N': 0}) +
            self.data['FLAG_OWN_REALTY'].map({'Y': 1, 'N': 0})
        )
        print("✓ Created ASSETS_SCORE")
        
        return self.data
    
    def encode_categorical(self):
        """Encode categorical variables"""
        print("\n" + "=" * 60)
        print("ENCODING CATEGORICAL VARIABLES")
        print("=" * 60)
        
        categorical_cols = [
            'CODE_GENDER',
            'FLAG_OWN_CAR',
            'FLAG_OWN_REALTY',
            'NAME_INCOME_TYPE',
            'NAME_EDUCATION_TYPE',
            'NAME_FAMILY_STATUS',
            'NAME_HOUSING_TYPE',
            'OCCUPATION_TYPE'
        ]
        
        for col in categorical_cols:
            if col in self.data.columns:
                le = LabelEncoder()
                # Handle NaN values
                self.data[f'{col}_ENCODED'] = le.fit_transform(
                    self.data[col].fillna('Unknown')
                )
                print(f"✓ Encoded {col}")
        
        return self.data
    
    def clean_data(self):
        """Clean and handle missing values"""
        print("\n" + "=" * 60)
        print("CLEANING DATA")
        print("=" * 60)
        
        # Check for missing values
        missing = self.data.isnull().sum()
        missing = missing[missing > 0]
        
        if len(missing) > 0:
            print("Missing values found:")
            for col, count in missing.items():
                print(f"  {col}: {count} ({count/len(self.data)*100:.2f}%)")
            
            # Fill missing values
            # Numerical columns with median
            num_cols = self.data.select_dtypes(include=[np.number]).columns
            for col in num_cols:
                if self.data[col].isnull().sum() > 0:
                    self.data[col].fillna(self.data[col].median(), inplace=True)
            
            # Categorical columns with mode
            cat_cols = self.data.select_dtypes(include=['object']).columns
            for col in cat_cols:
                if self.data[col].isnull().sum() > 0:
                    self.data[col].fillna(self.data[col].mode()[0], inplace=True)
            
            print("✓ Missing values filled")
        else:
            print("✓ No missing values found")
        
        # Remove outliers (extreme values)
        # For income, keep values within reasonable range
        print("\nRemoving outliers...")
        original_len = len(self.data)
        
        self.data = self.data[
            (self.data['AMT_INCOME_TOTAL'] < 1000000) &  # Income < 1M
            (self.data['AGE_YEARS'] >= 18) &  # Age >= 18
            (self.data['AGE_YEARS'] <= 100)  # Age <= 100
        ]
        
        removed = original_len - len(self.data)
        print(f"✓ Removed {removed} outliers ({removed/original_len*100:.2f}%)")
        
        return self.data
    
    def save_processed_data(self):
        """Save processed data to CSV"""
        print("\n" + "=" * 60)
        print("SAVING PROCESSED DATA")
        print("=" * 60)
        
        self.data.to_csv(self.output_file, index=False)
        print(f"✓ Saved to: {self.output_file}")
        print(f"  Records: {len(self.data)}")
        print(f"  Features: {len(self.data.columns)}")
        
        # Display sample
        print("\nSample data (first 5 rows):")
        print(self.data.head())
        
        return self.output_file
    
    def process_all(self):
        """Run complete preprocessing pipeline"""
        print("\n" + "=" * 70)
        print(" " * 15 + "CREDIT CARD DATA PREPROCESSING")
        print("=" * 70)
        
        # Step 1: Load data
        self.load_data()
        
        # Step 2: Create target variable
        self.create_target_variable()
        
        # Step 3: Merge data
        self.merge_data()
        
        # Step 4: Feature engineering
        self.feature_engineering()
        
        # Step 5: Encode categorical variables
        self.encode_categorical()
        
        # Step 6: Clean data
        self.clean_data()
        
        # Step 7: Save processed data
        output_file = self.save_processed_data()
        
        print("\n" + "=" * 70)
        print(" " * 20 + "✅ PREPROCESSING COMPLETE!")
        print("=" * 70)
        print(f"\nProcessed file: {output_file}")
        print("\nNext steps:")
        print("1. Use this file in train_models.py")
        print("2. Train your credit card approval model")
        print("3. Integrate with Flask API")
        print("=" * 70)
        
        return output_file


def main():
    """Main function"""
    # Create preprocessor
    preprocessor = CreditCardDataPreprocessor(data_dir='data/')
    
    # Run preprocessing
    try:
        output_file = preprocessor.process_all()
        print(f"\n✅ SUCCESS! Data saved to: {output_file}")
    except FileNotFoundError as e:
        print(f"\n❌ ERROR: {e}")
        print("\nMake sure you have downloaded the files:")
        print("  - application_record.csv")
        print("  - credit_record.csv")
        print("\nAnd placed them in the 'data/' folder")
    except Exception as e:
        print(f"\n❌ ERROR: {e}")
        import traceback
        traceback.print_exc()


if __name__ == '__main__':
    main()