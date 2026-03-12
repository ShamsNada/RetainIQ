// API Configuration
const API_URL = 'http://localhost:5000';

// Global Variables
let charts = {};
let liveInterval = null;
let isLiveActive = false;
let predictionsData = [];
let historicalData = [];

// Initialize Dashboard
document.addEventListener('DOMContentLoaded', function() {
    initializeCharts();
    loadHistoricalData();
    
    // Event Listeners
    document.getElementById('generateDataBtn').addEventListener('click', generateSampleData);
    document.getElementById('startLiveBtn').addEventListener('click', startLivePredictions);
    document.getElementById('stopLiveBtn').addEventListener('click', stopLivePredictions);
    document.getElementById('exportBtn').addEventListener('click', exportToCSV);
});

// ============================================
// CHART INITIALIZATION
// ============================================

function initializeCharts() {
    // 1. Historical Churn Rate (Line Chart)
    const ctx1 = document.getElementById('historicalChurnChart');
    charts.historicalChurn = new Chart(ctx1, {
        type: 'line',
        data: {
            labels: [],
            datasets: [{
                label: 'Churn Rate (%)',
                data: [],
                borderColor: '#ef4444',
                backgroundColor: 'rgba(239, 68, 68, 0.1)',
                tension: 0.4,
                fill: true
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    max: 100,
                    ticks: { callback: value => value + '%' }
                }
            }
        }
    });

    // 2. 5-Year Future Prediction (Line Chart with Projection)
    const ctx2 = document.getElementById('futureChurnChart');
    charts.futureChurn = new Chart(ctx2, {
        type: 'line',
        data: {
            labels: [],
            datasets: [
                {
                    label: 'Historical',
                    data: [],
                    borderColor: '#3b82f6',
                    backgroundColor: 'rgba(59, 130, 246, 0.1)',
                    tension: 0.4,
                    fill: true
                },
                {
                    label: 'Predicted',
                    data: [],
                    borderColor: '#8b5cf6',
                    backgroundColor: 'rgba(139, 92, 246, 0.1)',
                    borderDash: [5, 5],
                    tension: 0.4,
                    fill: true
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: true, position: 'top' }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    max: 100,
                    ticks: { callback: value => value + '%' }
                }
            }
        }
    });

    // 3. Churn Distribution (Doughnut)
    const ctx3 = document.getElementById('churnDistributionChart');
    charts.churnDistribution = new Chart(ctx3, {
        type: 'doughnut',
        data: {
            labels: ['High Risk', 'Low Risk'],
            datasets: [{
                data: [0, 0],
                backgroundColor: ['#ef4444', '#22c55e'],
                borderWidth: 2,
                borderColor: '#fff'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { position: 'bottom' }
            }
        }
    });

    // 4. Approval Trends (Multi-Line)
    const ctx4 = document.getElementById('approvalTrendsChart');
    charts.approvalTrends = new Chart(ctx4, {
        type: 'line',
        data: {
            labels: [],
            datasets: [
                {
                    label: 'Credit Card Approval',
                    data: [],
                    borderColor: '#3b82f6',
                    backgroundColor: 'rgba(59, 130, 246, 0.1)',
                    tension: 0.4
                },
                {
                    label: 'Loan Approval',
                    data: [],
                    borderColor: '#8b5cf6',
                    backgroundColor: 'rgba(139, 92, 246, 0.1)',
                    tension: 0.4
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: true, position: 'top' }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    max: 100,
                    ticks: { callback: value => value + '%' }
                }
            }
        }
    });

    // 5. Volume Chart (Bar)
    const ctx5 = document.getElementById('volumeChart');
    charts.volume = new Chart(ctx5, {
        type: 'bar',
        data: {
            labels: [],
            datasets: [{
                label: 'Predictions',
                data: [],
                backgroundColor: '#667eea',
                borderRadius: 8
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false }
            },
            scales: {
                y: { beginAtZero: true }
            }
        }
    });

    // 6. Risk Heatmap (Bar - Horizontal)
    const ctx6 = document.getElementById('riskHeatmapChart');
    charts.riskHeatmap = new Chart(ctx6, {
        type: 'bar',
        data: {
            labels: ['0-20%', '20-40%', '40-60%', '60-80%', '80-100%'],
            datasets: [{
                label: 'Customers',
                data: [0, 0, 0, 0, 0],
                backgroundColor: [
                    '#22c55e',
                    '#84cc16',
                    '#fbbf24',
                    '#fb923c',
                    '#ef4444'
                ],
                borderRadius: 8
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            indexAxis: 'y',
            plugins: {
                legend: { display: false }
            },
            scales: {
                x: { beginAtZero: true }
            }
        }
    });
}

// ============================================
// DATA GENERATION & LOADING
// ============================================

function loadHistoricalData() {
    // Generate 12 months of historical data
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    
    historicalData = months.map((month, index) => ({
        month: month,
        churnRate: 20 + Math.random() * 30, // 20-50%
        ccApproval: 60 + Math.random() * 25, // 60-85%
        loanApproval: 50 + Math.random() * 30, // 50-80%
        volume: Math.floor(50 + Math.random() * 100) // 50-150
    }));

    updateHistoricalCharts();
    generateFuturePrediction();
}

function generateFuturePrediction() {
    // Calculate trend from historical data
    const recentChurn = historicalData.slice(-3).map(d => d.churnRate);
    const avgChurn = recentChurn.reduce((a, b) => a + b, 0) / recentChurn.length;
    
    // Project 5 years (60 months) into the future
    const futureYears = ['2025', '2026', '2027', '2028', '2029', '2030'];
    const historicalYears = ['2023', '2024'];
    
    // Historical average per year
    const historicalAvg = [
        historicalData.slice(0, 6).reduce((a, b) => a + b.churnRate, 0) / 6,
        historicalData.slice(6, 12).reduce((a, b) => a + b.churnRate, 0) / 6
    ];
    
    // Predict with slight variation (trend-based)
    const trend = (historicalAvg[1] - historicalAvg[0]) / 1; // Yearly change
    let futureData = [];
    
    for (let i = 0; i < 6; i++) {
        const predicted = avgChurn + (trend * i) + (Math.random() * 5 - 2.5);
        futureData.push(Math.max(10, Math.min(70, predicted))); // Cap between 10-70%
    }
    
    // Update future chart
    charts.futureChurn.data.labels = [...historicalYears, ...futureYears];
    charts.futureChurn.data.datasets[0].data = [...historicalAvg, null, null, null, null, null, null];
    charts.futureChurn.data.datasets[1].data = [null, historicalAvg[1], ...futureData];
    charts.futureChurn.update();
    
    // Update trend indicator
    const trendDirection = trend > 0 ? '📈 Increasing' : '📉 Decreasing';
    const trendPercent = Math.abs(trend).toFixed(1);
    document.getElementById('churnTrend').textContent = `${trendDirection} (${trendPercent}%/year)`;
}

function updateHistoricalCharts() {
    // Update Historical Churn Chart
    charts.historicalChurn.data.labels = historicalData.map(d => d.month);
    charts.historicalChurn.data.datasets[0].data = historicalData.map(d => d.churnRate);
    charts.historicalChurn.update();
    
    // Update Approval Trends
    charts.approvalTrends.data.labels = historicalData.map(d => d.month);
    charts.approvalTrends.data.datasets[0].data = historicalData.map(d => d.ccApproval);
    charts.approvalTrends.data.datasets[1].data = historicalData.map(d => d.loanApproval);
    charts.approvalTrends.update();
    
    // Update Volume Chart
    charts.volume.data.labels = historicalData.map(d => d.month);
    charts.volume.data.datasets[0].data = historicalData.map(d => d.volume);
    charts.volume.update();
    
    // Update KPIs
    const avgChurn = (historicalData.reduce((a, b) => a + b.churnRate, 0) / historicalData.length).toFixed(1);
    document.getElementById('avgChurn').textContent = avgChurn + '%';
    
    document.getElementById('thisMonth').textContent = historicalData[historicalData.length - 1].volume;
}

// ============================================
// LIVE PREDICTIONS
// ============================================

function startLivePredictions() {
    if (isLiveActive) return;
    
    isLiveActive = true;
    document.getElementById('startLiveBtn').style.display = 'none';
    document.getElementById('stopLiveBtn').style.display = 'inline-block';
    
    // Update status
    const statusDiv = document.getElementById('liveStatus');
    statusDiv.innerHTML = '<span class="status-indicator active"></span><span>Stream Active</span>';
    
    // Clear placeholder
    document.getElementById('liveFeed').innerHTML = '';
    
    // Start generating predictions every 2 seconds
    liveInterval = setInterval(generateLivePrediction, 2000);
}

function stopLivePredictions() {
    isLiveActive = false;
    clearInterval(liveInterval);
    
    document.getElementById('startLiveBtn').style.display = 'inline-block';
    document.getElementById('stopLiveBtn').style.display = 'none';
    
    const statusDiv = document.getElementById('liveStatus');
    statusDiv.innerHTML = '<span class="status-indicator stopped"></span><span>Stream Stopped</span>';
}

async function generateLivePrediction() {
    // Generate random customer data
    const customerData = {
        customer_id: 'CUST' + Math.floor(Math.random() * 10000),
        age: 25 + Math.floor(Math.random() * 40),
        income: 30000 + Math.floor(Math.random() * 100000),
        credit_score: 600 + Math.floor(Math.random() * 200),
        balance: Math.floor(Math.random() * 200000),
        estimated_salary: 40000 + Math.floor(Math.random() * 80000),
        tenure: Math.floor(Math.random() * 15),
        num_products: 1 + Math.floor(Math.random() * 3),
        has_credit_card: Math.random() > 0.5 ? 1 : 0,
        is_active_member: Math.random() > 0.3 ? 1 : 0,
        employment_status: 1,
        num_dependents: Math.floor(Math.random() * 4),
        num_bank_accounts: 1 + Math.floor(Math.random() * 3),
        num_credit_cards: Math.floor(Math.random() * 3),
        debt_to_income: Math.random() * 0.5,
        assets_value: Math.floor(Math.random() * 500000),
        loan_amount: Math.floor(Math.random() * 300000),
        loan_term: 12 + Math.floor(Math.random() * 24),
        cibil_score: 600 + Math.floor(Math.random() * 200)
    };
    
    try {
        const response = await fetch(`${API_URL}/predict`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(customerData)
        });
        
        const result = await response.json();
        addPredictionToStream(result);
        addPredictionToTable(result);
        updateDashboardMetrics();
        
    } catch (error) {
        console.error('Live prediction error:', error);
    }
}

function addPredictionToStream(result) {
    const feed = document.getElementById('liveFeed');
    const item = document.createElement('div');
    item.className = 'feed-item';
    
    const churnRisk = result.churn_assessment.risk_level;
    const ccStatus = result.credit_card_assessment?.approved ? '✅' : '❌';
    const loanStatus = result.loan_assessment?.approved ? '✅' : '❌';
    
    item.innerHTML = `
        <span class="feed-time">${new Date().toLocaleTimeString()}</span>
        <span class="feed-id">${result.customer_id}</span>
        <span class="feed-churn ${churnRisk.toLowerCase()}">${churnRisk} Risk</span>
        <span class="feed-status">CC: ${ccStatus} | Loan: ${loanStatus}</span>
    `;
    
    feed.insertBefore(item, feed.firstChild);
    
    // Keep only last 10 items
    while (feed.children.length > 10) {
        feed.removeChild(feed.lastChild);
    }
    
    // Store prediction
    predictionsData.push({
        timestamp: new Date(),
        ...result
    });
}

function addPredictionToTable(result) {
    const tbody = document.getElementById('predictionsTableBody');
    
    // Remove placeholder if exists
    const placeholder = tbody.querySelector('.no-data');
    if (placeholder) {
        tbody.innerHTML = '';
    }
    
    const row = document.createElement('tr');
    const churnRisk = result.churn_assessment.risk_level;
    const ccApproved = result.credit_card_assessment?.approved;
    const loanApproved = result.loan_assessment?.approved;
    
    row.innerHTML = `
        <td>${new Date().toLocaleString()}</td>
        <td>${result.customer_id}</td>
        <td><span class="badge ${churnRisk.toLowerCase()}">${churnRisk}</span></td>
        <td><span class="badge ${ccApproved ? 'approved' : 'rejected'}">${ccApproved ? 'Approved' : 'Rejected'}</span></td>
        <td><span class="badge ${loanApproved ? 'approved' : 'rejected'}">${loanApproved ? 'Approved' : 'Rejected'}</span></td>
        <td>${result.recommendation.message}</td>
    `;
    
    tbody.insertBefore(row, tbody.firstChild);
    
    // Keep only last 20 rows
    while (tbody.children.length > 20) {
        tbody.removeChild(tbody.lastChild);
    }
}

// ============================================
// DASHBOARD METRICS UPDATE
// ============================================

function updateDashboardMetrics() {
    if (predictionsData.length === 0) return;
    
    // Total predictions
    document.getElementById('totalPredictions').textContent = predictionsData.length;
    
    // High churn count
    const highChurn = predictionsData.filter(p => p.churn_assessment.risk_level === 'High').length;
    document.getElementById('highChurnCount').textContent = highChurn;
    
    // CC approvals
    const ccApprovals = predictionsData.filter(p => p.credit_card_assessment?.approved).length;
    document.getElementById('ccApprovals').textContent = ccApprovals;
    
    // Loan approvals
    const loanApprovals = predictionsData.filter(p => p.loan_assessment?.approved).length;
    document.getElementById('loanApprovals').textContent = loanApprovals;
    
    // Success rate
    const successRate = ((ccApprovals + loanApprovals) / (predictionsData.length * 2) * 100).toFixed(1);
    document.getElementById('successRate').textContent = successRate + '%';
    
    // Update distribution chart
    const lowChurn = predictionsData.length - highChurn;
    charts.churnDistribution.data.datasets[0].data = [highChurn, lowChurn];
    charts.churnDistribution.update();
    
    // Update risk heatmap
    const riskBuckets = [0, 0, 0, 0, 0];
    predictionsData.forEach(p => {
        const prob = p.churn_assessment.probability * 100;
        if (prob < 20) riskBuckets[0]++;
        else if (prob < 40) riskBuckets[1]++;
        else if (prob < 60) riskBuckets[2]++;
        else if (prob < 80) riskBuckets[3]++;
        else riskBuckets[4]++;
    });
    charts.riskHeatmap.data.datasets[0].data = riskBuckets;
    charts.riskHeatmap.update();
    
    // Calculate median risk
    const risks = predictionsData.map(p => p.churn_assessment.probability * 100).sort((a, b) => a - b);
    const median = risks[Math.floor(risks.length / 2)];
    document.getElementById('medianRisk').textContent = median.toFixed(1) + '%';
    
    // Update last update time
    document.getElementById('lastUpdate').textContent = new Date().toLocaleTimeString();
}

// ============================================
// SAMPLE DATA GENERATION
// ============================================

async function generateSampleData() {
    const btn = document.getElementById('generateDataBtn');
    btn.disabled = true;
    btn.textContent = 'Generating...';
    
    // Generate 20 sample predictions quickly
    for (let i = 0; i < 20; i++) {
        await generateLivePrediction();
        await new Promise(resolve => setTimeout(resolve, 100));
    }
    
    btn.disabled = false;
    btn.textContent = 'Generate Sample Data';
}

// ============================================
// EXPORT FUNCTIONALITY
// ============================================

function exportToCSV() {
    if (predictionsData.length === 0) {
        alert('No data to export!');
        return;
    }
    
    // Create CSV content
    let csv = 'Timestamp,Customer ID,Churn Risk,Churn Probability,CC Approved,CC Probability,Loan Approved,Loan Probability\n';
    
    predictionsData.forEach(p => {
        csv += `${p.timestamp.toLocaleString()},`;
        csv += `${p.customer_id},`;
        csv += `${p.churn_assessment.risk_level},`;
        csv += `${p.churn_assessment.probability},`;
        csv += `${p.credit_card_assessment?.approved || false},`;
        csv += `${p.credit_card_assessment?.probability || 0},`;
        csv += `${p.loan_assessment?.approved || false},`;
        csv += `${p.loan_assessment?.probability || 0}\n`;
    });
    
    // Create download link
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `retainiq_predictions_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
}