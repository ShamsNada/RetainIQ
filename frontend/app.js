// API Configuration
const API_URL = 'http://localhost:5000';

// DOM Elements
const customerForm = document.getElementById('customerForm');
const resultsSection = document.getElementById('resultsSection');
const loadingSpinner = document.getElementById('loadingSpinner');
const resultsContent = document.getElementById('resultsContent');
const errorMessage = document.getElementById('errorMessage');
const resetBtn = document.getElementById('resetBtn');
const submitBtn = document.getElementById('submitBtn');

// Chart instances
let churnChart = null;
let approvalChart = null;
let riskDistributionChart = null;

// Event Listeners
customerForm.addEventListener('submit', handleFormSubmit);
resetBtn.addEventListener('click', resetForm);

// Check API health on page load
window.addEventListener('load', checkAPIHealth);

async function checkAPIHealth() {
    try {
        const response = await fetch(`${API_URL}/health`);
        const data = await response.json();
        console.log('API Health:', data);
    } catch (error) {
        console.error('API is not accessible:', error);
        showError('Warning: Cannot connect to API server. Please ensure Flask app is running.');
    }
}

async function handleFormSubmit(e) {
    e.preventDefault();
    
    // Show results section and loading
    resultsSection.style.display = 'block';
    loadingSpinner.style.display = 'block';
    resultsContent.style.display = 'none';
    errorMessage.style.display = 'none';
    submitBtn.disabled = true;
    submitBtn.textContent = 'Processing...';
    
    // Scroll to results
    resultsSection.scrollIntoView({ behavior: 'smooth' });
    
    // Collect form data
    const formData = new FormData(customerForm);
    const data = {};
    
    formData.forEach((value, key) => {
        if (['customer_id'].includes(key)) {
            data[key] = value;
        } else {
            data[key] = parseFloat(value);
        }
    });
    
    console.log('Sending data:', data);
    
    try {
        const response = await fetch(`${API_URL}/predict`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(data)
        });
        
        const result = await response.json();
        console.log('API Response:', result);
        
        if (!response.ok) {
            throw new Error(result.error || 'Prediction failed');
        }
        
        displayResults(result);
        createVisualizations(result);
        
    } catch (error) {
        console.error('Error:', error);
        showError(`Error: ${error.message}`);
    } finally {
        loadingSpinner.style.display = 'none';
        submitBtn.disabled = false;
        submitBtn.textContent = 'Get Recommendation';
    }
}

function displayResults(data) {
    errorMessage.style.display = 'none';
    resultsContent.style.display = 'block';
    
    displayChurnRisk(data.churn_assessment);
    
    if (data.credit_card_assessment) {
        displayCreditCardAssessment(data.credit_card_assessment);
    }
    
    if (data.loan_assessment) {
        displayLoanAssessment(data.loan_assessment);
    }
    
    if (data.recommendation) {
        displayRecommendation(data.recommendation);
    }
}

function displayChurnRisk(churn) {
    const riskIndicator = document.getElementById('churnRisk');
    const progressBar = document.getElementById('churnProgress');
    const probabilityText = document.getElementById('churnProbability');
    
    const riskLevel = churn.risk_level;
    const probability = churn.probability;
    
    riskIndicator.innerHTML = `
        <span class="risk-badge ${riskLevel.toLowerCase()}">${riskLevel} Risk</span>
    `;
    
    const percentage = (probability * 100).toFixed(1);
    progressBar.style.width = `${percentage}%`;
    progressBar.className = `progress-bar ${riskLevel.toLowerCase()}`;
    
    probabilityText.textContent = `Churn Probability: ${percentage}%`;
}

function displayCreditCardAssessment(assessment) {
    const statusDiv = document.getElementById('creditCardStatus');
    const progressBar = document.getElementById('creditCardProgress');
    const probabilityText = document.getElementById('creditCardProbability');
    const detailsDiv = document.getElementById('creditCardDetails');
    
    const approved = assessment.approved;
    const probability = assessment.probability;
    
    statusDiv.innerHTML = `
        <span class="status-badge ${approved ? 'approved' : 'rejected'}">
            ${approved ? '✓ Approved' : '✗ Not Approved'}
        </span>
    `;
    
    const percentage = (probability * 100).toFixed(1);
    progressBar.style.width = `${percentage}%`;
    progressBar.className = `progress-bar ${approved ? 'approved' : 'rejected'}`;
    
    probabilityText.textContent = `Approval Probability: ${percentage}%`;
    
    if (approved && assessment.recommended_limit) {
        detailsDiv.innerHTML = `
            <div class="detail-item">
                <span class="detail-label">Recommended Credit Limit:</span>
                <span class="detail-value">$${assessment.recommended_limit.toLocaleString()}</span>
            </div>
        `;
    } else if (assessment.message) {
        detailsDiv.innerHTML = `
            <div class="detail-message">${assessment.message}</div>
        `;
    } else {
        detailsDiv.innerHTML = '';
    }
}

function displayLoanAssessment(assessment) {
    const statusDiv = document.getElementById('loanStatus');
    const progressBar = document.getElementById('loanProgress');
    const probabilityText = document.getElementById('loanProbability');
    const detailsDiv = document.getElementById('loanDetails');
    
    const approved = assessment.approved;
    const probability = assessment.probability;
    
    statusDiv.innerHTML = `
        <span class="status-badge ${approved ? 'approved' : 'rejected'}">
            ${approved ? '✓ Approved' : '✗ Not Approved'}
        </span>
    `;
    
    const percentage = (probability * 100).toFixed(1);
    progressBar.style.width = `${percentage}%`;
    progressBar.className = `progress-bar ${approved ? 'approved' : 'rejected'}`;
    
    probabilityText.textContent = `Approval Probability: ${percentage}%`;
    
    if (approved && assessment.max_loan_amount) {
        detailsDiv.innerHTML = `
            <div class="detail-item">
                <span class="detail-label">Maximum Loan Amount:</span>
                <span class="detail-value">$${assessment.max_loan_amount.toLocaleString()}</span>
            </div>
            <div class="detail-item">
                <span class="detail-label">Interest Rate:</span>
                <span class="detail-value">${assessment.interest_rate}% per annum</span>
            </div>
        `;
    } else if (assessment.message) {
        detailsDiv.innerHTML = `
            <div class="detail-message">${assessment.message}</div>
        `;
    } else {
        detailsDiv.innerHTML = '';
    }
}

function displayRecommendation(recommendation) {
    const contentDiv = document.getElementById('recommendationContent');
    
    let html = `<h4>${recommendation.message}</h4>`;
    
    if (recommendation.products && recommendation.products.length > 0) {
        html += '<div class="products-list">';
        recommendation.products.forEach(product => {
            html += `
                <div class="product-item">
                    <div class="product-type">${product.type}</div>
                    <div class="product-confidence">
                        Confidence: ${(product.confidence * 100).toFixed(1)}%
                    </div>
                    <div class="product-priority priority-${product.priority.toLowerCase()}">
                        ${product.priority} Priority
                    </div>
                </div>
            `;
        });
        html += '</div>';
    }
    
    if (recommendation.suggestion) {
        html += `<p class="suggestion"><strong>Suggestion:</strong> ${recommendation.suggestion}</p>`;
    }
    
    if (recommendation.retention_suggestions) {
        html += '<div class="retention-suggestions"><strong>Retention Strategies:</strong><ul>';
        recommendation.retention_suggestions.forEach(suggestion => {
            html += `<li>${suggestion}</li>`;
        });
        html += '</ul></div>';
    }
    
    contentDiv.innerHTML = html;
}

// ============================================
// VISUALIZATION FUNCTIONS USING CHART.JS
// ============================================

function createVisualizations(data) {
    // Destroy existing charts
    if (churnChart) churnChart.destroy();
    if (approvalChart) approvalChart.destroy();
    if (riskDistributionChart) riskDistributionChart.destroy();
    
    // Create new charts
    createChurnGauge(data.churn_assessment);
    createApprovalComparison(data);
    createRiskDistribution(data);
}

function createChurnGauge(churnData) {
    const ctx = document.getElementById('churnGaugeChart');
    if (!ctx) return;
    
    const probability = churnData.probability * 100;
    const remaining = 100 - probability;
    
    churnChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: ['Churn Risk', 'Retention'],
            datasets: [{
                data: [probability, remaining],
                backgroundColor: [
                    probability > 50 ? '#ef4444' : '#22c55e',
                    '#e5e7eb'
                ],
                borderWidth: 0
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '75%',
            plugins: {
                legend: {
                    display: true,
                    position: 'bottom'
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            return context.label + ': ' + context.parsed.toFixed(1) + '%';
                        }
                    }
                }
            }
        }
    });
}

function createApprovalComparison(data) {
    const ctx = document.getElementById('approvalComparisonChart');
    if (!ctx) return;
    
    const creditCardProb = data.credit_card_assessment ? 
        data.credit_card_assessment.probability * 100 : 0;
    const loanProb = data.loan_assessment ? 
        data.loan_assessment.probability * 100 : 0;
    
    approvalChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: ['Credit Card', 'Loan'],
            datasets: [{
                label: 'Approval Probability (%)',
                data: [creditCardProb, loanProb],
                backgroundColor: [
                    creditCardProb > 50 ? '#3b82f6' : '#94a3b8',
                    loanProb > 50 ? '#8b5cf6' : '#94a3b8'
                ],
                borderRadius: 8,
                barThickness: 60
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                y: {
                    beginAtZero: true,
                    max: 100,
                    ticks: {
                        callback: function(value) {
                            return value + '%';
                        }
                    }
                }
            },
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            return 'Probability: ' + context.parsed.y.toFixed(1) + '%';
                        }
                    }
                }
            }
        }
    });
}

function createRiskDistribution(data) {
    const ctx = document.getElementById('riskDistributionChart');
    if (!ctx) return;
    
    const churnRisk = data.churn_assessment.probability * 100;
    const creditRisk = data.credit_card_assessment ? 
        (1 - data.credit_card_assessment.probability) * 100 : 0;
    const loanRisk = data.loan_assessment ? 
        (1 - data.loan_assessment.probability) * 100 : 0;
    
    riskDistributionChart = new Chart(ctx, {
        type: 'radar',
        data: {
            labels: ['Churn Risk', 'Credit Card Risk', 'Loan Risk'],
            datasets: [{
                label: 'Risk Assessment',
                data: [churnRisk, creditRisk, loanRisk],
                backgroundColor: 'rgba(239, 68, 68, 0.2)',
                borderColor: 'rgba(239, 68, 68, 1)',
                borderWidth: 2,
                pointBackgroundColor: 'rgba(239, 68, 68, 1)',
                pointBorderColor: '#fff',
                pointHoverBackgroundColor: '#fff',
                pointHoverBorderColor: 'rgba(239, 68, 68, 1)'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                r: {
                    beginAtZero: true,
                    max: 100,
                    ticks: {
                        stepSize: 20,
                        callback: function(value) {
                            return value + '%';
                        }
                    }
                }
            },
            plugins: {
                legend: {
                    display: false
                }
            }
        }
    });
}

function showError(message) {
    errorMessage.textContent = message;
    errorMessage.style.display = 'block';
    resultsContent.style.display = 'none';
    loadingSpinner.style.display = 'none';
}

function resetForm() {
    customerForm.reset();
    resultsSection.style.display = 'none';
    errorMessage.style.display = 'none';
    
    // Destroy charts
    if (churnChart) churnChart.destroy();
    if (approvalChart) approvalChart.destroy();
    if (riskDistributionChart) riskDistributionChart.destroy();
    
    window.scrollTo({ top: 0, behavior: 'smooth' });
}