// Utility functions
async function api(url, options = {}) {
    try {
        const response = await fetch(url, {
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            },
            ...options
        });
        return await response.json();
    } catch (error) {
        console.error('API Error:', error);
        return { error: error.message };
    }
}

function showGenericPopup(title, message, type = 'error') {
    const popup = document.getElementById('genericPopup');
    const titleEl = document.getElementById('genericPopupTitle');
    const messageEl = document.getElementById('genericPopupMessage');
    const iconEl = document.getElementById('genericPopupIcon');
    
    if (!popup) return;
    
    titleEl.textContent = title;
    messageEl.textContent = message;
    iconEl.textContent = type === 'error' ? '⚠️' : type === 'success' ? '✅' : 'ℹ️';
    popup.style.display = 'flex';
}

function applyTheme(theme) {
    if (theme === 'dark') {
        document.documentElement.setAttribute('data-theme', 'dark');
    } else {
        document.documentElement.removeAttribute('data-theme');
    }
}

function initTheme() {
    const theme = localStorage.getItem('theme') || 'light';
    applyTheme(theme);
}

// Chat Widget
const chatToggle = document.getElementById('chatToggle');
const chatWindow = document.getElementById('chatWindow');
const chatBody = document.getElementById('chatBody');
const chatInput = document.getElementById('chatInput');

if (chatToggle) {
    chatToggle.addEventListener('click', () => {
        chatWindow.classList.toggle('open');
        if (chatWindow.classList.contains('open')) {
            chatInput.focus();
        }
    });
}

let chatHistory = [];

async function sendChat() {
    const message = chatInput.value.trim();
    if (!message) return;
    
    // Add user message
    const userBubble = document.createElement('div');
    userBubble.className = 'chat-bubble user';
    userBubble.textContent = message;
    chatBody.appendChild(userBubble);
    chatInput.value = '';
    chatBody.scrollTop = chatBody.scrollHeight;
    
    chatHistory.push({ role: 'user', content: message });
    
    // Call API
    const response = await api('/api/chat', {
        method: 'POST',
        body: JSON.stringify({ history: chatHistory })
    });
    
    const aiText = response.response || response.error || "Sorry, I couldn't understand that.";
    chatHistory.push({ role: 'assistant', content: aiText });
    
    // Add AI response
    const aiBubble = document.createElement('div');
    aiBubble.className = 'chat-bubble ai';
    aiBubble.textContent = aiText;
    chatBody.appendChild(aiBubble);
    chatBody.scrollTop = chatBody.scrollHeight;
}

if (chatInput) {
    chatInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') sendChat();
    });
}

// Page Chat Widget (for /chat route)
let pageChatHistory = [];

async function sendPageChat() {
    const pageChatInput = document.getElementById('pageChatInput');
    const pageChatBody = document.getElementById('pageChatBody');
    if(!pageChatInput || !pageChatBody) return;
    
    const message = pageChatInput.value.trim();
    if (!message) return;
    
    const suggested = document.getElementById('suggestedQuestions');
    if (suggested) suggested.style.display = 'none';
    
    // Add user message
    const userBubble = document.createElement('div');
    userBubble.className = 'chat-bubble user';
    userBubble.textContent = message;
    pageChatBody.appendChild(userBubble);
    pageChatInput.value = '';
    pageChatBody.scrollTop = pageChatBody.scrollHeight;
    
    pageChatHistory.push({ role: 'user', content: message });
    
    // Add thinking indicator
    const thinkingBubble = document.createElement('div');
    thinkingBubble.className = 'chat-bubble ai thinking-indicator';
    thinkingBubble.innerHTML = 'Thinking...';
    pageChatBody.appendChild(thinkingBubble);
    pageChatBody.scrollTop = pageChatBody.scrollHeight;
    
    // Call API
    const response = await api('/api/chat', {
        method: 'POST',
        body: JSON.stringify({ history: pageChatHistory })
    });
    
    // Remove thinking
    thinkingBubble.remove();
    
    const aiText = response.response || response.error || "Sorry, I couldn't understand that.";
    pageChatHistory.push({ role: 'assistant', content: aiText });
    
    // Add AI response
    const aiBubble = document.createElement('div');
    aiBubble.className = 'chat-bubble ai';
    aiBubble.textContent = aiText;
    pageChatBody.appendChild(aiBubble);
    pageChatBody.scrollTop = pageChatBody.scrollHeight;
}

// Tab Switching
function switchTab(tabId) {
    ['manual', 'photo', 'voice', 'batch'].forEach(id => {
        const el = document.getElementById(id + 'Tab');
        if (el) el.style.display = 'none';
    });
    document.getElementById('confirmScreen').style.display = 'none';
    const target = document.getElementById(tabId + 'Tab');
    if (target) target.style.display = 'block';
}

// Manual Expense
async function saveManualExpense(e) {
    e.preventDefault();
    const data = {
        amount: document.getElementById('manualAmount').value,
        merchant: document.getElementById('manualMerchant').value,
        category: document.getElementById('manualCategory').value,
        date: document.getElementById('manualDate').value,
        notes: document.getElementById('manualNotes').value,
        source: 'manual',
        payment_method: document.getElementById('manualPaymentMethod').value || 'upi',
        type: transactionType || 'expense'
    };
    
    const saved = await api('/api/expenses', { method: 'POST', body: JSON.stringify(data) });
    document.getElementById('manualForm').reset();
    document.getElementById('manualDate').valueAsDate = new Date();
    showExpenseSuccessPopup(saved);
}

// Photo Scan
async function handleReceiptUpload(e) {
    const file = e.target.files[0];
    if (!file) return;
    
    document.getElementById('photoLoading').style.display = 'block';
    
    const formData = new FormData();
    formData.append('receipt', file);
    
    try {
        const response = await fetch('/api/expenses/scan', {
            method: 'POST',
            body: formData
        });
        const data = await response.json();
        
        document.getElementById('photoLoading').style.display = 'none';
        
        if (data.error) {
            showGenericPopup('Scan Failed', data.error, 'error');
            switchTab('manual');
            document.getElementById('manualAmount').focus();
            return;
        }
        
        showConfirmation(data);
    } catch (error) {
        document.getElementById('photoLoading').style.display = 'none';
        showGenericPopup('Scan Failed', "Couldn't read that receipt clearly. Enter the details manually.", 'error');
        switchTab('manual');
        document.getElementById('manualAmount').focus();
    }
}

// Batch Upload
let batchParsedData = [];

async function handleBatchUpload(e) {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    
    document.getElementById('batchLoading').style.display = 'block';
    document.getElementById('batchResults').style.display = 'none';
    
    const formData = new FormData();
    for (let i = 0; i < files.length; i++) {
        formData.append('receipts', files[i]);
    }
    
    try {
        const response = await fetch('/api/expenses/batch', {
            method: 'POST',
            body: formData
        });
        const data = await response.json();
        
        document.getElementById('batchLoading').style.display = 'none';
        
        if (data.error) {
            showGenericPopup('Batch Scan Failed', data.error, 'error');
            return;
        }
        
        batchParsedData = data.parsed_items || [];
        
        const list = document.getElementById('batchResultsList');
        list.innerHTML = '';
        batchParsedData.forEach((item, index) => {
            list.innerHTML += `<li style="margin-bottom: 8px; padding: 8px; background: rgba(255,255,255,0.05); border-radius: 4px;">
                <strong>${item.merchant}</strong>: ₹${item.amount.toFixed(2)} <br>
                <small>${item.category} | ${item.date}</small>
            </li>`;
        });
        
        document.getElementById('batchResults').style.display = 'block';
    } catch (error) {
        document.getElementById('batchLoading').style.display = 'none';
        showGenericPopup('Batch Scan Failed', "Couldn't process batch receipts.", 'error');
    }
}

async function saveBatchExpenses() {
    if (!batchParsedData || batchParsedData.length === 0) return;
    
    for (const item of batchParsedData) {
        await api('/api/expenses', { method: 'POST', body: JSON.stringify(item) });
    }
    
    document.getElementById('batchResults').style.display = 'none';
    document.getElementById('batchInput').value = '';
    batchParsedData = [];
    alert("Batch expenses saved successfully!");
    window.location.href = '/';
}

// Voice Entry
let recognition;
function startVoiceEntry() {
    const btn = document.getElementById('voiceBtn');
    const status = document.getElementById('voiceStatus');
    const heard = document.getElementById('voiceHeard');
    
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
        alert("Voice recognition isn't supported in this browser.");
        return;
    }
    
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    
    recognition.onstart = function() {
        btn.classList.add('listening');
        status.textContent = 'Listening…';
        heard.textContent = '';
    };
    
    recognition.onresult = async function(event) {
        const text = event.results[0][0].transcript;
        heard.textContent = `Heard: "${text}"`;
        
        status.textContent = 'Processing…';
        btn.classList.remove('listening');
        
        const data = await api('/api/expenses/voice', {
            method: 'POST',
            body: JSON.stringify({ text })
        });
        
        status.textContent = 'Tap to speak';
        showConfirmation(data);
    };
    
    recognition.onerror = function(event) {
        btn.classList.remove('listening');
        status.textContent = 'Tap to speak';
        alert("Couldn't understand voice. Please try again or enter manually.");
    };
    
    recognition.start();
}

// Confirmation
function showConfirmation(data) {
    document.getElementById('photoTab').style.display = 'none';
    document.getElementById('voiceTab').style.display = 'none';
    
    const confirmScreen = document.getElementById('confirmScreen');
    confirmScreen.style.display = 'block';
    
    document.getElementById('confirmAmount').value = data.amount || '';
    document.getElementById('confirmMerchant').value = data.merchant || '';
    document.getElementById('confirmCategory').value = data.category || '';
    document.getElementById('confirmDate').value = data.date || new Date().toISOString().split('T')[0];
    document.getElementById('confirmSource').value = data.source || 'manual';
    document.getElementById('confirmImage').value = data.receipt_image || '';
}

async function saveConfirmedExpense(e) {
    e.preventDefault();
    const data = {
        amount: document.getElementById('confirmAmount').value,
        merchant: document.getElementById('confirmMerchant').value,
        category: document.getElementById('confirmCategory').value,
        date: document.getElementById('confirmDate').value,
        source: document.getElementById('confirmSource').value,
        receipt_image: document.getElementById('confirmImage').value,
        payment_method: document.getElementById('confirmPaymentMethod').value || 'upi',
        type: document.getElementById('confirmType')?.value || 'expense'
    };
    
    if (navigator.vibrate) navigator.vibrate(50);
    
    const saved = await api('/api/expenses', { method: 'POST', body: JSON.stringify(data) });
    document.getElementById('confirmScreen').style.display = 'none';
    showExpenseSuccessPopup(saved);
}

// Expense Success Popup Logic
let popupTimeout;
let lastSavedExpenseId = null;

function showExpenseSuccessPopup(expense) {
    const modal = document.getElementById('expenseConfirmationModal');
    if (!modal) return;
    
    // Haptic feedback on successful save
    if (navigator.vibrate) navigator.vibrate(50);
    
    lastSavedExpenseId = expense.id;
    
    document.getElementById('popupAmount').textContent = `₹${parseFloat(expense.amount).toFixed(2)}`;
    document.getElementById('popupCategory').textContent = expense.category;
    document.getElementById('popupCatIcon').textContent = expense.category.charAt(0).toUpperCase();
    document.getElementById('popupDate').textContent = expense.date;
    
    const popupNotes = document.getElementById('popupNotes');
    if (popupNotes) {
        if (expense.notes) {
            popupNotes.textContent = expense.notes;
            popupNotes.style.display = 'block';
        } else {
            popupNotes.style.display = 'none';
        }
    }
    
    modal.style.display = 'flex';
    
    // Auto dismiss
    clearTimeout(popupTimeout);
    popupTimeout = setTimeout(() => {
        modal.style.display = 'none';
        if (window.location.pathname === '/add') {
            window.location.href = '/';
        }
    }, 4000);
}

async function undoExpense() {
    if (!lastSavedExpenseId) return;
    await api(`/api/expenses/${lastSavedExpenseId}`, { method: 'DELETE' });
    document.getElementById('expenseConfirmationModal').style.display = 'none';
    clearTimeout(popupTimeout);
}

// Close popup on outside click
window.addEventListener('click', (e) => {
    const modal = document.getElementById('expenseConfirmationModal');
    if (e.target === modal) {
        modal.style.display = 'none';
        clearTimeout(popupTimeout);
    }
});

// Archive
let allExpenses = [];
async function loadArchive() {
    allExpenses = await api('/api/expenses');
    renderArchive(allExpenses);
}

function renderArchive(expenses) {
    const tbody = document.getElementById('archiveBody');
    const emptyState = document.getElementById('archiveEmpty');
    const container = document.querySelector('.data-table-container');
    if (!tbody) return;
    
    tbody.innerHTML = '';
    
    if (expenses.length === 0) {
        emptyState.style.display = 'block';
        container.style.display = 'none';
        return;
    }
    
    emptyState.style.display = 'none';
    container.style.display = 'block';
    
    expenses.sort((a,b) => new Date(b.date) - new Date(a.date)).forEach(exp => {
        const tr = document.createElement('tr');
        
        let iconHtml = `<div class="circle-badge" style="background: ${exp.type === 'income' ? 'var(--jade)' : 'var(--moss-soft)'}; color: ${exp.type === 'income' ? 'white' : 'var(--moss-deep)'};">${exp.merchant.charAt(0)}</div>`;
        if (exp.receipt_image) {
            iconHtml = `<img src="/${exp.receipt_image}" class="circle-badge" style="object-fit: cover;">`;
        }
        
        tr.innerHTML = `
            <td class="mono-right" style="text-align: left;">${exp.date}</td>
            <td>
                <div class="flex-cell">
                    ${iconHtml}
                    ${exp.merchant}
                </div>
            </td>
            <td>${exp.category}</td>
            <td class="mono-right">₹${parseFloat(exp.amount).toFixed(2)}</td>
            <td>
                <div style="display: flex; gap: 4px;">
                    <button class="btn btn-secondary" style="padding: 4px 8px; font-size: 13px;" onclick="editExpense('${exp.id}', ${exp.amount}, '${exp.merchant.replace(/'/g, "\\'")}', '${exp.category.replace(/'/g, "\\'")}', '${exp.date}', '${exp.notes ? exp.notes.replace(/'/g, "\\'") : ""}', '${exp.payment_method || 'upi'}', '${exp.type || 'expense'}')">Edit</button>
                    <button class="btn btn-destructive" style="padding: 4px 8px; font-size: 13px;" onclick="deleteExpense('${exp.id}')">Delete</button>
                </div>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

function filterArchive() {
    const q = document.getElementById('archiveSearch').value.toLowerCase();
    const c = document.getElementById('archiveCategory')?.value || '';
    const t = document.getElementById('archiveType')?.value || '';
    const d = document.getElementById('archiveDate').value;
    
    const filtered = allExpenses.filter(e => {
        const matchSearch = e.merchant.toLowerCase().includes(q) || e.category.toLowerCase().includes(q);
        const matchCategory = !c || e.category === c;
        const matchType = !t || e.type === t;
        const matchDate = !d || e.date === d;
        return matchSearch && matchCategory && matchType && matchDate;
    });
    renderArchive(filtered);
}

function openReceiptModal(exp) {
    document.getElementById('modalMerchant').textContent = exp.merchant;
    document.getElementById('modalAmount').textContent = `₹${parseFloat(exp.amount).toFixed(2)}`;
    document.getElementById('modalDetails').textContent = `${exp.date} | ${exp.category} | Source: ${exp.source}`;
    
    const imgContainer = document.getElementById('modalImageContainer');
    const img = document.getElementById('modalImage');
    
    if (exp.receipt_image) {
        img.src = '/' + exp.receipt_image;
        imgContainer.style.display = 'block';
    } else {
        imgContainer.style.display = 'none';
    }
    
    document.getElementById('receiptModal').style.display = 'flex';
}

async function deleteExpense(id) {
    if (confirm('Are you sure you want to delete this expense?')) {
        await api(`/api/expenses/${id}`, { method: 'DELETE' });
        loadArchive();
    }
}

function editExpense(id, amount, merchant, category, date, notes, payment_method, type) {
    document.getElementById('confirmScreen').style.display = 'block';
    document.getElementById('confirmAmount').value = amount;
    document.getElementById('confirmMerchant').value = merchant;
    document.getElementById('confirmCategory').value = category;
    document.getElementById('confirmDate').value = date;
    document.getElementById('confirmPaymentMethod').value = payment_method || 'upi';
    document.getElementById('confirmType').value = type || 'expense';
    
    if (document.getElementById('confirmNotes')) {
        document.getElementById('confirmNotes').value = notes || '';
    }
    
    document.getElementById('confirmSource').value = 'manual';
    document.getElementById('confirmImage').value = '';
    
    // Change form submit to update instead of create
    const form = document.getElementById('confirmForm');
    form.onsubmit = async function(e) {
        e.preventDefault();
        const data = {
            amount: document.getElementById('confirmAmount').value,
            merchant: document.getElementById('confirmMerchant').value,
            category: document.getElementById('confirmCategory').value,
            date: document.getElementById('confirmDate').value,
            notes: document.getElementById('confirmNotes') ? document.getElementById('confirmNotes').value : '',
            payment_method: document.getElementById('confirmPaymentMethod').value,
            type: document.getElementById('confirmType').value
        };
        
        await api(`/api/expenses/${id}`, { method: 'PUT', body: JSON.stringify(data) });
        document.getElementById('confirmScreen').style.display = 'none';
        loadArchive();
    };
}

function exportData(format) {
    const link = document.createElement('a');
    link.href = `/api/export/${format}`;
    link.download = `expenses.${format}`;
    link.click();
}

// Onboarding
const ONBOARDING_STEPS = [
    { title: "Spend with clarity.", body: "Track every rupee without the spreadsheet.", action: "Next" },
    { title: "Log an expense in seconds.", body: "Manual entry gets it done fast.", action: "Next" },
    { title: "Or just snap the receipt.", body: "Let AI read the merchant and amount.", action: "Next" },
    { title: "Say it instead of typing it.", body: "I spent 200 rupees at the pharmacy.", action: "Next" },
    { title: "See where it's really going.", body: "Beautiful charts show your habits.", action: "Next" },
    { title: "Ask questions about your spending.", body: "How much did I spend on food this month?", action: "Next" },
    { title: "Every receipt, saved for later.", body: "Useful for returns, warranty claims, taxes.", action: "Next" },
    { title: "Scan a stack of receipts at once.", body: "For grocery runs or trip expenses.", action: "Next" },
    { title: "Share your monthly recap.", body: "Export beautifully designed summary cards.", action: "Next" },
    { title: "Camera & Mic access.", body: "Camera access lets you scan receipts. Microphone access lets you log expenses by voice.", action: "Start tracking" }
];

let currentStep = 0;

function renderOnboarding() {
    if (localStorage.getItem('onboarding_complete') === 'true') return;
    
    const container = document.getElementById('onboardingContainer');
    if (!container) return;
    
    const step = ONBOARDING_STEPS[currentStep];
    
    let dotsHtml = ONBOARDING_STEPS.map((_, i) => `<div class="progress-dot ${i === currentStep ? 'active' : ''}"></div>`).join('');
    
    container.innerHTML = `
        <div class="modal-overlay">
            <div class="onboarding-card reveal-card">
                <button class="skip-btn" onclick="finishOnboarding()">Skip</button>
                <h2 style="margin-bottom: 16px;">${step.title}</h2>
                <p style="color: var(--slate); margin-bottom: 32px; font-size: 16px;">${step.body}</p>
                <button class="btn btn-primary" onclick="nextOnboardingStep()">${step.action}</button>
                <div class="onboarding-progress">
                    ${dotsHtml}
                </div>
            </div>
        </div>
    `;
}

function nextOnboardingStep() {
    if (currentStep < ONBOARDING_STEPS.length - 1) {
        currentStep++;
        renderOnboarding();
    } else {
        finishOnboarding();
    }
}

function finishOnboarding() {
    localStorage.setItem('onboarding_complete', 'true');
    const container = document.getElementById('onboardingContainer');
    if (container) container.innerHTML = '';
}

// Initialization
document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    
    if (window.location.pathname === '/archive') {
        loadArchive();
    }
    
    if (window.location.pathname === '/add') {
        const urlParams = new URLSearchParams(window.location.search);
        const method = urlParams.get('method');
        if (method && ['manual', 'photo', 'voice', 'batch'].includes(method)) {
            switchTab(method);
        } else {
            switchTab('manual');
        }
    }
    
    // Sidebar Add Dropdown Toggle
    const addDropdownToggle = document.getElementById('addDropdownToggle');
    if (addDropdownToggle) {
        addDropdownToggle.addEventListener('click', (e) => {
            e.preventDefault();
            const menu = document.getElementById('addDropdownMenu');
            const chevron = document.getElementById('addDropdownChevron');
            if (menu.style.display === 'none' || menu.style.display === '') {
                menu.style.display = 'block';
                if(chevron) chevron.style.transform = 'rotate(180deg)';
            } else {
                menu.style.display = 'none';
                if(chevron) chevron.style.transform = 'rotate(0deg)';
            }
        });
    }
    
    const shareBtn = document.getElementById('shareSummaryBtn');
    if (shareBtn) {
        shareBtn.addEventListener('click', async () => {
            const summaryCard = document.getElementById('summaryCard');
            if (!summaryCard || typeof html2canvas === 'undefined') {
                // Fallback to text share
                const total = document.getElementById('dashboardTotal').textContent;
                const savings = document.getElementById('dashboardSavings').textContent;
                const text = `Check out my SpendSmart AI summary!\nTotal Spent: ${total}\nEstimated Savings: ${savings}\n\nTrack your expenses easily with SpendSmart!`;
                if (navigator.share) {
                    try { await navigator.share({ title: 'My SpendSmart Summary', text }); } catch(e) {}
                } else {
                    navigator.clipboard.writeText(text).then(() => alert("Summary copied to clipboard!"));
                }
                return;
            }
            
            // Populate summary card with latest data
            document.getElementById('summaryTotal').textContent = document.getElementById('dashboardTotal').textContent;
            document.getElementById('summarySavings').textContent = document.getElementById('dashboardSavings').textContent;
            const countEl = document.getElementById('summaryCount');
            if (countEl) countEl.textContent = document.getElementById('dashboardCount').textContent;
            
            // Build top categories
            try {
                const expenses = await api('/api/expenses');
                if (Array.isArray(expenses)) {
                    const catTotals = {};
                    expenses.forEach(e => {
                        catTotals[e.category] = (catTotals[e.category] || 0) + parseFloat(e.amount);
                    });
                    const sorted = Object.entries(catTotals).sort((a,b) => b[1] - a[1]).slice(0, 3);
                    document.getElementById('summaryCategories').innerHTML = 
                        'Top: ' + sorted.map(([cat, amt]) => `${cat} \u20b9${amt.toFixed(0)}`).join(' · ');
                }
            } catch(e) {}
            
            // Move card on-screen temporarily for capture
            const container = document.getElementById('summaryCardContainer');
            container.style.left = '0';
            container.style.position = 'fixed';
            container.style.zIndex = '-1';
            
            try {
                const canvas = await html2canvas(summaryCard, {
                    backgroundColor: null,
                    scale: 2,
                    useCORS: true
                });
                
                canvas.toBlob(async (blob) => {
                    // Try native share first (mobile)
                    if (navigator.share && navigator.canShare) {
                        const file = new File([blob], 'spendsmart-summary.png', { type: 'image/png' });
                        const shareData = { files: [file], title: 'My SpendSmart Summary' };
                        if (navigator.canShare(shareData)) {
                            try {
                                await navigator.share(shareData);
                                return;
                            } catch(e) {}
                        }
                    }
                    
                    // Fallback: download PNG
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = 'spendsmart-summary.png';
                    a.click();
                    URL.revokeObjectURL(url);
                }, 'image/png');
            } catch(e) {
                console.error('html2canvas error:', e);
                alert('Could not generate summary image.');
            } finally {
                container.style.left = '-9999px';
                container.style.position = 'absolute';
                container.style.zIndex = '';
            }
        });
    }
    
    renderOnboarding();
    
    // Bills page initialization
    if (window.location.pathname === '/bills') {
        loadBills();
    }
    
    // Goals page initialization
    if (window.location.pathname === '/goals') {
        loadGoals();
    }
    
    // Team add page initialization
    if (window.location.pathname === '/add') {
        (async () => {
            const session = await api('/api/session');
            if (session.mode === 'team') {
                loadMembers();
            }
        })();
    }
    
    // Entry modal check
    checkEntryModal();
});

// Bills Management
async function loadBills() {
    const bills = await api('/api/recurring');
    const list = document.getElementById('billsList');
    const empty = document.getElementById('billsEmpty');
    if (!list) return;
    
    list.innerHTML = '';
    
    if (!bills || bills.length === 0) {
        empty.style.display = 'block';
        return;
    }
    
    empty.style.display = 'none';
    
    bills.forEach(bill => {
        const card = document.createElement('div');
        card.className = 'form-card';
        card.style.marginBottom = '12px';
        
        const today = new Date();
        const dueDate = bill.last_paid ? new Date(bill.last_paid) : null;
        const daysUntilDue = bill.due_day - today.getDate();
        let statusText = "Paid this month";
        let statusClass = "dot jade";
        
        if (!bill.last_paid || bill.last_paid.substring(0, 7) !== today.toISOString().substring(0, 7)) {
            if (daysUntilDue < 0) {
                statusText = "Overdue";
                statusClass = "dot red";
            } else if (daysUntilDue <= 3) {
                statusText = `Due in ${daysUntilDue} days`;
                statusClass = "dot amber";
            }
        }
        
        card.innerHTML = `
            <div style="display: flex; justify-content: space-between; align-items: center;">
                <div>
                    <strong>${bill.name}</strong>
                    <p style="color: var(--slate); margin: 4px 0;">₹${parseFloat(bill.amount).toFixed(2)} • ${bill.category}</p>
                    <div class="group-item" style="margin: 0;">
                        <div class="${statusClass}"></div> ${statusText}
                    </div>
                </div>
                <div style="display: flex; gap: 8px;">
                    <button class="btn btn-secondary" style="padding: 4px 12px; font-size: 13px;" onclick="openAddBillModal('${bill.id}', '${bill.name}', ${bill.amount}, '${bill.category}', '${bill.payment_method}', ${bill.due_day}, '${bill.last_paid || ''}')">Edit</button>
                    <button class="btn btn-primary" style="padding: 4px 12px; font-size: 13px;" onclick="markBillPaid('${bill.id}')">Paid</button>
                </div>
            </div>
        `;
        list.appendChild(card);
    });
}

function openAddBillModal(id = '', name = '', amount = '', category = '', payment_method = 'upi', due_day = '', last_paid = '') {
    document.getElementById('billId').value = id;
    document.getElementById('billName').value = name;
    document.getElementById('billAmount').value = amount;
    document.getElementById('billCategory').value = category;
    document.getElementById('billPaymentMethod').value = payment_method;
    document.getElementById('billDueDay').value = due_day;
    document.getElementById('billModal').style.display = 'flex';
}

async function saveBill(e) {
    e.preventDefault();
    const id = document.getElementById('billId').value;
    const data = {
        name: document.getElementById('billName').value,
        amount: document.getElementById('billAmount').value,
        category: document.getElementById('billCategory').value,
        payment_method: document.getElementById('billPaymentMethod').value,
        due_day: document.getElementById('billDueDay').value,
        last_paid: document.getElementById('billDueDay').value ? '' : undefined
    };
    
    if (id) {
        await api(`/api/recurring/${id}`, { method: 'PUT', body: JSON.stringify(data) });
    } else {
        await api('/api/recurring', { method: 'POST', body: JSON.stringify(data) });
    }
    
    document.getElementById('billModal').style.display = 'none';
    document.getElementById('billForm').reset();
    loadBills();
}

async function markBillPaid(id) {
    await api(`/api/recurring/${id}/mark-paid`, { method: 'POST' });
    loadBills();
}

// Goals Management
async function loadGoals() {
    const goals = await api('/api/goals');
    const list = document.getElementById('goalsList');
    const empty = document.getElementById('goalsEmpty');
    if (!list) return;
    
    list.innerHTML = '';
    
    if (!goals || goals.length === 0) {
        empty.style.display = 'block';
        return;
    }
    
    empty.style.display = 'none';
    
    goals.forEach(goal => {
        const progress = Math.min((goal.saved_amount / goal.target_amount) * 100, 100);
        const card = document.createElement('div');
        card.className = 'form-card';
        card.style.marginBottom = '12px';
        
        card.innerHTML = `
            <h3 style="margin-bottom: 8px;">${goal.name}</h3>
            <div style="background: var(--border-soft); border-radius: var(--radius-sm); height: 8px; margin-bottom: 8px;">
                <div style="background: var(--jade); width: ${progress}%; height: 100%; border-radius: var(--radius-sm);"></div>
            </div>
            <div style="display: flex; justify-content: space-between; font-size: 14px;">
                <span>₹${parseFloat(goal.saved_amount).toFixed(2)} / ₹${parseFloat(goal.target_amount).toFixed(2)}</span>
                <span>${Math.round(progress)}%</span>
            </div>
            <div style="margin-top: 12px; display: flex; gap: 8px;">
                <button class="btn btn-secondary" style="flex: 1; font-size: 13px;" onclick="addContribution('${goal.id}')">+ Add ₹500</button>
                <button class="btn btn-secondary" style="flex: 1; font-size: 13px;" onclick="openAddGoalModal('${goal.id}', '${goal.name}', ${goal.target_amount}, ${goal.saved_amount}, '${goal.target_date || ''}')">Edit</button>
            </div>
        `;
        list.appendChild(card);
    });
}

function openAddGoalModal(id = '', name = '', target_amount = '', saved_amount = '', target_date = '') {
    document.getElementById('goalId').value = id;
    document.getElementById('goalName').value = name;
    document.getElementById('goalTargetAmount').value = target_amount;
    document.getElementById('goalSavedAmount').value = saved_amount;
    document.getElementById('goalTargetDate').value = target_date;
    document.getElementById('goalModal').style.display = 'flex';
}

async function saveGoal(e) {
    e.preventDefault();
    const id = document.getElementById('goalId').value;
    const data = {
        name: document.getElementById('goalName').value,
        target_amount: document.getElementById('goalTargetAmount').value,
        saved_amount: document.getElementById('goalSavedAmount').value,
        target_date: document.getElementById('goalTargetDate').value
    };
    
    if (id) {
        await api(`/api/goals/${id}`, { method: 'PUT', body: JSON.stringify(data) });
    } else {
        await api('/api/goals', { method: 'POST', body: JSON.stringify(data) });
    }
    
    document.getElementById('goalModal').style.display = 'none';
    document.getElementById('goalForm').reset();
    loadGoals();
}

async function addContribution(goalId) {
    const goals = await api('/api/goals');
    const goal = goals.find(g => g.id === goalId);
    if (goal) {
        const newAmount = parseFloat(goal.saved_amount) + 500;
        await api(`/api/goals/${goalId}`, { 
            method: 'PUT', 
            body: JSON.stringify({ saved_amount: newAmount }) 
        });
        loadGoals();
    }
}

// Payment method toggle
function setConfirmPaymentMethod(method) {
    document.getElementById('confirmPaymentMethod').value = method;
    document.getElementById('confirmMethodCash').classList.toggle('active-toggle', method === 'cash');
    document.getElementById('confirmMethodUpi').classList.toggle('active-toggle', method === 'upi');
}

// Session / Entry Modal
async function checkEntryModal() {
    const session = await api('/api/session');
    if (!session.name) {
        const modal = document.getElementById('entryModal');
        if (modal) modal.style.display = 'flex';
    }
}

window.setMode = function(mode) {
    document.getElementById('userMode').value = mode;
    document.getElementById('modePersonal').classList.toggle('active-toggle', mode === 'personal');
    document.getElementById('modeTeam').classList.toggle('active-toggle', mode === 'team');
};

window.handleEntry = async function(e) {
    e.preventDefault();
    const name = document.getElementById('userName').value.trim();
    const mode = document.getElementById('userMode').value;
    
    await api('/api/session', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({ name, mode })
    });
    
    document.getElementById('entryModal').style.display = 'none';
    
    if (mode === 'team') {
        window.location.href = '/trip-setup';
    }
};

// Team Add Page Functions
let teamPaymentMethod = 'upi';
let dateOption = 'now';

window.setTeamPaymentMethod = function(method) {
    teamPaymentMethod = method;
    document.getElementById('teamMethodCash').classList.toggle('active-toggle', method === 'cash');
    document.getElementById('teamMethodUpi').classList.toggle('active-toggle', method === 'upi');
};

window.setDateOption = function(option) {
    dateOption = option;
    document.getElementById('dateNowBtn').classList.toggle('active-toggle', option === 'now');
    document.getElementById('dateCustomBtn').classList.toggle('active-toggle', option === 'custom');
    document.getElementById('teamDate').style.display = option === 'custom' ? 'block' : 'none';
};

window.openMemberModal = function() {
    document.getElementById('memberModal').style.display = 'flex';
};

window.addMember = async function(e) {
    e.preventDefault();
    const session = await api('/api/session');
    if (!session.active_group_id) {
        showGenericPopup('Error', 'No active trip selected. Please create or select a trip first.', 'error');
        return;
    }
    
    const data = {
        name: document.getElementById('memberName').value,
        position: document.getElementById('memberPosition').value,
        contact: document.getElementById('memberContact').value
    };
    
    const result = await api(`/api/groups/${session.active_group_id}/members`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(data)
    });
    
    if (result.error) {
        showGenericPopup('Error', result.error, 'error');
        return;
    }
    
    document.getElementById('memberModal').style.display = 'none';
    document.getElementById('memberForm').reset();
    await loadMembers();
    showGenericPopup('Success', 'Member added successfully!', 'success');
};

async function loadMembers() {
    const session = await api('/api/session');
    if (!session.active_group_id) return;
    
    const groups = await api('/api/groups');
    const group = groups.find(g => g.id === session.active_group_id);
    if (!group) return;
    
    const tbody = document.getElementById('membersTable');
    const empty = document.getElementById('membersEmpty');
    if (!tbody) return;
    
    tbody.innerHTML = '';
    
    if (!group.members || group.members.length === 0) {
        empty.style.display = 'block';
        return;
    }
    
    empty.style.display = 'none';
    
    const select = document.getElementById('teamSpentBy');
    select.innerHTML = '<option value="">Select member</option>';
    group.members.forEach(m => {
        select.innerHTML += `<option value="${m.id}">${m.name}</option>`;
        
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${m.name}</td>
            <td>${m.position || ''}</td>
            <td>${m.contact || ''}</td>
            <td>
                <button class="btn btn-destructive" style="padding: 4px 8px; font-size: 13px;" onclick="removeMember('${m.id}')">Remove</button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

window.removeMember = async function(memberId) {
    const session = await api('/api/session');
    await api(`/api/groups/${session.active_group_id}/members/${memberId}`, { method: 'DELETE' });
    loadMembers();
};

window.saveTeamExpense = async function(e) {
    e.preventDefault();
    const session = await api('/api/session');
    const data = {
        amount: document.getElementById('teamAmount').value,
        merchant: 'Team Expense',
        category: document.getElementById('teamCategory').value,
        date: dateOption === 'custom' ? document.getElementById('teamDate').value : new Date().toISOString().split('T')[0],
        notes: document.getElementById('teamNotes').value,
        payment_method: teamPaymentMethod,
        type: 'expense',
        source: 'manual',
        group_id: session.active_group_id,
        spent_by: document.getElementById('teamSpentBy').value
    };
    
    await api('/api/expenses', { method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(data) });
    document.getElementById('teamExpenseForm').reset();
    alert('Expense added!');
};

window.switchTrip = async function(groupId) {
    await api('/api/session', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({ active_group_id: groupId })
    });
    window.location.reload();
};
