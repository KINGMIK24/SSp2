// Chart.js global config
Chart.defaults.font.family = "'Inter', sans-serif";
Chart.defaults.color = "#6B7280";
Chart.defaults.scale.grid.color = "rgba(30,36,27,0.06)";

const chartColors = [
    '#4A5D45', // moss
    '#1B8A6B', // jade
    '#C97A2B', // amber
    '#B23A32', // ledger-red
    '#6B7280', // slate
    '#262F22', // moss-deep
    '#EEF1EA', // sidebar-tint
    '#1E241B'  // ink
];

function computeSummary(expenses) {
    const total_spend = expenses.filter(e => e.type !== 'income').reduce((sum, e) => sum + parseFloat(e.amount), 0);
    const total_income = expenses.filter(e => e.type === 'income').reduce((sum, e) => sum + parseFloat(e.amount), 0);
    
    const categories = {};
    expenses.filter(e => e.type !== 'income').forEach(e => {
        categories[e.category] = (categories[e.category] || 0) + parseFloat(e.amount);
    });
    
    const months = {};
    expenses.filter(e => e.type !== 'income').forEach(e => {
        const month = e.date.substring(0, 7);
        months[month] = (months[month] || 0) + parseFloat(e.amount);
    });
    
    const merchants = {};
    expenses.filter(e => e.type !== 'income').forEach(e => {
        merchants[e.merchant] = (merchants[e.merchant] || 0) + parseFloat(e.amount);
    });
    
    const monthly_category = {};
    expenses.filter(e => e.type !== 'income').forEach(e => {
        const month = e.date.substring(0, 7);
        const cat = e.category;
        if (!monthly_category[month]) monthly_category[month] = {};
        monthly_category[month][cat] = (monthly_category[month][cat] || 0) + parseFloat(e.amount);
    });
    
    return {
        total_spend,
        total_income,
        net_this_month: total_income - total_spend,
        estimated_savings: total_spend * 0.15,
        category_breakdown: categories,
        monthly_totals: months,
        monthly_category_totals: monthly_category,
        top_merchants: Object.entries(merchants).sort((a, b) => b[1] - a[1]).slice(0, 5).reduce((acc, [k, v]) => { acc[k] = v; return acc; }, {}),
        count: expenses.length
    };
}

async function loadDashboard() {
    if (!document.getElementById('dashboardTotal')) return;
    
    try {
        const session = await api('/api/session');
        const isTeam = session.mode === 'team';
        
        if (isTeam && session.active_group_id) {
            const summary = await api(`/api/groups/${session.active_group_id}/summary`);
            const allExpenses = await api('/api/expenses');
            const teamExpenses = allExpenses.filter(e => e.group_id === session.active_group_id);
            const summaryData = computeSummary(teamExpenses);
            
            document.getElementById('dashboardTotal').textContent = `₹${summary.total_spent.toFixed(2)}`;
            document.getElementById('dashboardNet').textContent = `₹${summary.remaining.toFixed(2)}`;
            
            const netEl = document.getElementById('dashboardNet');
            if (netEl) {
                netEl.textContent = `₹${summary.remaining.toFixed(2)}`;
            }
            
            document.getElementById('dashboardSavings').textContent = `₹${summaryData.estimated_savings.toFixed(2)}`;
            document.getElementById('dashboardCount').textContent = summaryData.count;
            
            const upiBudgetBar = document.getElementById('upiBudgetBar');
            const upiBudgetPercent = document.getElementById('upiBudgetPercent');
            const cashBudgetBar = document.getElementById('cashBudgetBar');
            const cashBudgetPercent = document.getElementById('cashBudgetPercent');
            if (upiBudgetBar) upiBudgetBar.parentElement.style.display = 'none';
            if (cashBudgetBar) cashBudgetBar.parentElement.style.display = 'none';
            
            renderCharts(summaryData);
            renderMemberChart(summary.members, summary.member_spend);
        } else {
            const summary = await api('/api/summary');
            const budgetStatus = await api('/api/budgets/status');
            
            document.getElementById('dashboardTotal').textContent = `₹${summary.total_spend.toFixed(2)}`;
            document.getElementById('dashboardNet').textContent = `₹${summary.net_this_month.toFixed(2)}`;
            
            const netEl = document.getElementById('dashboardNet');
            if (netEl) {
                netEl.textContent = `₹${summary.net_this_month.toFixed(2)}`;
            }
            
            document.getElementById('dashboardSavings').textContent = `₹${summary.estimated_savings.toFixed(2)}`;
            document.getElementById('dashboardCount').textContent = summary.count;
            
            if (budgetStatus.cash) {
                const cashBar = document.getElementById('cashBudgetBar');
                const cashPercent = document.getElementById('cashBudgetPercent');
                if (cashBar) {
                    cashBar.style.width = `${budgetStatus.cash.percent_used}%`;
                    cashBar.style.background = budgetStatus.cash.percent_used >= 90 ? 'var(--ledger-red)' : 'var(--jade)';
                }
                if (cashPercent) cashPercent.textContent = `${budgetStatus.cash.percent_used}%`;
            }
            if (budgetStatus.upi) {
                const upiBar = document.getElementById('upiBudgetBar');
                const upiPercent = document.getElementById('upiBudgetPercent');
                if (upiBar) {
                    upiBar.style.width = `${budgetStatus.upi.percent_used}%`;
                    upiBar.style.background = budgetStatus.upi.percent_used >= 90 ? 'var(--ledger-red)' : 'var(--moss)';
                }
                if (upiPercent) upiPercent.textContent = `${budgetStatus.upi.percent_used}%`;
            }
            
            renderCharts(summary);
        }
    } catch (e) {
        console.error("Dashboard fetch error:", e);
    }
}

function renderMemberChart(members, memberSpend) {
    const labels = members.map(m => m.name);
    const data = members.map(m => memberSpend[m.id] || 0);
    
    if (document.getElementById('memberChart')) {
        new Chart(document.getElementById('memberChart'), {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Spent by member',
                    data: data,
                    backgroundColor: ['#4A5D45', '#1B8A6B', '#C97A2B', '#B23A32', '#6B7280'],
                    borderRadius: 4
                }]
            },
            options: { responsive: true, maintainAspectRatio: false }
        });
    }
}

function renderCharts(summary) {
    const catLabels = Object.keys(summary.category_breakdown);
    const catData = Object.values(summary.category_breakdown);
    
    const monthLabels = Object.keys(summary.monthly_totals);
    const monthData = Object.values(summary.monthly_totals);

    const merchantLabels = Object.keys(summary.top_merchants);
    const merchantData = Object.values(summary.top_merchants);

    // 1. Pie Chart
    if (document.getElementById('pieChart')) {
        new Chart(document.getElementById('pieChart'), {
            type: 'pie',
            data: {
                labels: catLabels,
                datasets: [{ data: catData, backgroundColor: chartColors }]
            },
            options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'right' } } }
        });
    }

    // 2. Bar Chart
    if (document.getElementById('barChart')) {
        new Chart(document.getElementById('barChart'), {
            type: 'bar',
            data: {
                labels: monthLabels,
                datasets: [{ label: 'Monthly Spend', data: monthData, backgroundColor: '#4A5D45', borderRadius: 4 }]
            },
            options: { responsive: true, maintainAspectRatio: false }
        });
    }

    // 3. Line Chart
    if (document.getElementById('lineChart')) {
        new Chart(document.getElementById('lineChart'), {
            type: 'line',
            data: {
                labels: monthLabels,
                datasets: [{ label: 'Trend', data: monthData, borderColor: '#1B8A6B', tension: 0.4 }]
            },
            options: { responsive: true, maintainAspectRatio: false }
        });
    }

    // 4. Doughnut Chart
    if (document.getElementById('doughnutChart')) {
        new Chart(document.getElementById('doughnutChart'), {
            type: 'doughnut',
            data: {
                labels: merchantLabels,
                datasets: [{ data: merchantData, backgroundColor: chartColors }]
            },
            options: { responsive: true, maintainAspectRatio: false }
        });
    }
    
    // 5. Stacked Bar
    if (document.getElementById('stackedBarChart')) {
        const mLabels = Object.keys(summary.monthly_category_totals || {});
        const categoriesSet = new Set();
        mLabels.forEach(m => {
            Object.keys(summary.monthly_category_totals[m]).forEach(c => categoriesSet.add(c));
        });
        
        const categoriesArray = Array.from(categoriesSet);
        const stackedDatasets = categoriesArray.map((cat, index) => {
            return {
                label: cat,
                data: mLabels.map(m => summary.monthly_category_totals[m][cat] || 0),
                backgroundColor: chartColors[index % chartColors.length]
            };
        });

        new Chart(document.getElementById('stackedBarChart'), {
            type: 'bar',
            data: {
                labels: mLabels,
                datasets: stackedDatasets
            },
            options: { responsive: true, maintainAspectRatio: false, scales: { x: { stacked: true }, y: { stacked: true } } }
        });
    }

    // 6. Radar Chart
    if (document.getElementById('radarChart')) {
        const budgetData = catData.map(val => val * 1.2 || 100);
        new Chart(document.getElementById('radarChart'), {
            type: 'radar',
            data: {
                labels: catLabels.length ? catLabels : ['Food', 'Transport', 'Shopping', 'Utilities', 'Entertainment'],
                datasets: [
                    { label: 'Actual Spend', data: catData.length ? catData : [65, 59, 90, 81, 56], borderColor: '#1B8A6B', backgroundColor: 'rgba(27, 138, 107, 0.2)' },
                    { label: 'Estimated Budget', data: catData.length ? budgetData : [80, 70, 100, 90, 70], borderColor: '#C97A2B', backgroundColor: 'rgba(201, 122, 43, 0.2)' }
                ]
            },
            options: { responsive: true, maintainAspectRatio: false }
        });
    }

    // 7. Horizontal Bar
    if (document.getElementById('horizontalBarChart')) {
        new Chart(document.getElementById('horizontalBarChart'), {
            type: 'bar',
            data: {
                labels: catLabels.slice(0,5),
                datasets: [{ label: 'Top Categories', data: catData.slice(0,5), backgroundColor: '#4A5D45', borderRadius: 4 }]
            },
            options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false }
        });
    }

    // 8. Area Chart
    if (document.getElementById('areaChart')) {
        new Chart(document.getElementById('areaChart'), {
            type: 'line',
            data: {
                labels: monthLabels,
                datasets: [{ label: 'Cumulative Spend', data: monthData, borderColor: '#B23A32', backgroundColor: 'rgba(178, 58, 50, 0.1)', fill: true }]
            },
            options: { responsive: true, maintainAspectRatio: false }
        });
    }
}

document.addEventListener('DOMContentLoaded', () => {
    const path = window.location.pathname;
    if (path === '/' || path === '/dashboard/personal' || path === '/dashboard/team') {
        loadDashboard();
    }
});