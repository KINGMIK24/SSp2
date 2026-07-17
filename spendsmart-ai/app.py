import os
import json
import uuid
import sqlite3
from datetime import datetime, timezone
from flask import Flask, render_template, request, jsonify, send_from_directory, redirect
from werkzeug.utils import secure_filename
from dotenv import load_dotenv
import groq

# Load environment variables
load_dotenv()

app = Flask(__name__)
app.config['UPLOAD_FOLDER'] = 'data/receipts'
app.config['DATA_FILE'] = 'data/expenses.db'
app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024  # 16MB max upload

# Initialize Groq client
try:
    groq_client = groq.Groq(api_key=os.environ.get("GROQ_API_KEY", ""))
except Exception as e:
    groq_client = None
    print(f"Warning: Groq client initialization failed: {e}")

# Ensure directories exist
os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)
os.makedirs('data', exist_ok=True)

def get_db_connection():
    conn = sqlite3.connect(app.config['DATA_FILE'])
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    try:
        conn = get_db_connection()
        conn.execute('''
            CREATE TABLE IF NOT EXISTS expenses (
                id TEXT PRIMARY KEY,
                amount REAL,
                merchant TEXT,
                category TEXT,
                date TEXT,
                notes TEXT,
                receipt_image TEXT,
                source TEXT,
                created_at TEXT,
                payment_method TEXT DEFAULT 'upi',
                type TEXT DEFAULT 'expense',
                group_id TEXT,
                spent_by TEXT
            )
        ''')
        conn.commit()
    except Exception as e:
        print(f"Database initialization error: {e}")
    finally:
        conn.close()

init_db()

# Helper functions
def load_expenses():
    try:
        conn = get_db_connection()
        expenses = conn.execute('SELECT * FROM expenses').fetchall()
        conn.close()
        return [dict(row) for row in expenses]
    except Exception as e:
        print(f"Error loading expenses: {e}")
        return []

def generate_id():
    return str(uuid.uuid4())

# Routes

@app.route('/')
def index():
    session = load_session()
    if not session.get('name'):
        return render_template('entry.html')
    if session.get('mode') == 'team':
        return redirect('/dashboard/team')
    return render_template('index.html')

@app.route('/dashboard/personal')
def personal_dashboard():
    return render_template('index.html')

@app.route('/dashboard/team')
def team_dashboard():
    session = load_session()
    if not session.get('active_group_id'):
        return redirect('/trip-setup')
    return render_template('team_dashboard.html')

@app.route('/trip-setup')
def trip_setup():
    return render_template('trip_setup.html')

@app.route('/add')
def add_expense():
    session = load_session()
    if session.get('mode') == 'team':
        return render_template('team_add.html')
    return render_template('add_expense.html')

@app.route('/archive')
def archive():
    return render_template('archive.html')

@app.route('/onboarding')
def onboarding():
    return render_template('onboarding.html')

@app.route('/chat')
def chat_page():
    return render_template('chat.html')

# API Endpoints

@app.route('/api/expenses', methods=['GET'])
def get_expenses():
    try:
        expenses = load_expenses()
        month = request.args.get('month')
        category = request.args.get('category')
        group_id = request.args.get('group_id')
        
        if month:
            expenses = [e for e in expenses if e['date'].startswith(month)]
        if category:
            expenses = [e for e in expenses if e['category'] == category]
        if group_id:
            expenses = [e for e in expenses if e.get('group_id') == group_id]
            
        return jsonify(expenses)
    except Exception as e:
        print(f"Error in get_expenses: {e}")
        return jsonify({"error": "Failed to fetch expenses"}), 500

@app.route('/api/expenses', methods=['POST'])
def add_expense_api():
    try:
        data = request.json
        
        new_expense = {
            "id": generate_id(),
            "amount": float(data.get('amount', 0)),
            "merchant": data.get('merchant', ''),
            "category": data.get('category', 'Uncategorized'),
            "date": data.get('date', datetime.now().strftime("%Y-%m-%d")),
            "notes": data.get('notes', ''),
            "receipt_image": data.get('receipt_image', ''),
            "source": data.get('source', 'manual'),
            "created_at": datetime.now(timezone.utc).isoformat(),
            "payment_method": data.get('payment_method', 'upi'),
            "type": data.get('type', 'expense'),
            "group_id": data.get('group_id'),
            "spent_by": data.get('spent_by')
        }
        
        conn = get_db_connection()
        conn.execute('''
            INSERT INTO expenses (id, amount, merchant, category, date, notes, receipt_image, source, created_at, payment_method, type, group_id, spent_by)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ''', (
            new_expense['id'], new_expense['amount'], new_expense['merchant'], 
            new_expense['category'], new_expense['date'], new_expense['notes'], 
            new_expense['receipt_image'], new_expense['source'], new_expense['created_at'],
            new_expense['payment_method'], new_expense['type'],
            new_expense['group_id'], new_expense['spent_by']
        ))
        conn.commit()
        conn.close()
        
        return jsonify(new_expense), 201
    except Exception as e:
        print(f"Error in add_expense_api: {e}")
        return jsonify({"error": "Failed to add expense"}), 500

@app.route('/api/expenses/<expense_id>', methods=['PUT'])
def update_expense(expense_id):
    try:
        data = request.json
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute('''
            UPDATE expenses SET amount=?, merchant=?, category=?, date=?, notes=?, payment_method=?, type=?, group_id=?, spent_by=? 
            WHERE id=?
        ''', (
            float(data.get('amount', 0)),
            data.get('merchant', ''),
            data.get('category', 'Uncategorized'),
            data.get('date', datetime.now().strftime("%Y-%m-%d")),
            data.get('notes', ''),
            data.get('payment_method', 'upi'),
            data.get('type', 'expense'),
            data.get('group_id'),
            data.get('spent_by'),
            expense_id
        ))
        conn.commit()
        
        if cursor.rowcount > 0:
            conn.close()
            return jsonify({"message": "Expense updated"}), 200
        
        conn.close()
        return jsonify({"error": "Expense not found"}), 404
    except Exception as e:
        print(f"Error in update_expense: {e}")
        return jsonify({"error": "Failed to update expense"}), 500

@app.route('/api/expenses/<expense_id>', methods=['DELETE'])
def delete_expense(expense_id):
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute('DELETE FROM expenses WHERE id = ?', (expense_id,))
        conn.commit()
        
        if cursor.rowcount > 0:
            conn.close()
            return jsonify({"message": "Expense deleted"}), 200
        
        conn.close()
        return jsonify({"error": "Expense not found"}), 404
    except Exception as e:
        print(f"Error in delete_expense: {e}")
        return jsonify({"error": "Failed to delete expense"}), 500

@app.route('/api/expenses/scan', methods=['POST'])
def scan_receipt():
    if 'receipt' not in request.files:
        return jsonify({"error": "No file part"}), 400
    
    file = request.files['receipt']
    if file.filename == '':
        return jsonify({"error": "No selected file"}), 400
        
    if file:
        filename = secure_filename(file.filename)
        # Add timestamp to ensure uniqueness
        base, ext = os.path.splitext(filename)
        filename = f"{base}_{int(datetime.now().timestamp())}{ext}"
        filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
        file.save(filepath)
        
        # Call Groq for OCR
        parsed_data = {
            "amount": 0,
            "merchant": "Unknown Merchant",
            "category": "Uncategorized",
            "date": datetime.now().strftime("%Y-%m-%d"),
            "receipt_image": f"data/receipts/{filename}",
            "source": "photo",
            "payment_method": "upi"
        }
        
        if groq_client:
            try:
                import base64
                with open(filepath, "rb") as image_file:
                    encoded_string = base64.b64encode(image_file.read()).decode('utf-8')
                
                # Use a vision model to parse the receipt
                response = groq_client.chat.completions.create(
                    model="llama-3.2-90b-vision-preview",
                    messages=[
                        {
                            "role": "user",
                            "content": [
                                {
                                    "type": "text", 
                                    "text": "Extract the total amount, merchant name, date (YYYY-MM-DD), inferred category, and payment method (cash or upi) from this receipt. Return ONLY valid JSON with keys: amount (float), merchant (string), date (string), category (string), payment_method (string: 'cash' or 'upi'). No markdown, no prose."
                                },
                                {
                                    "type": "image_url",
                                    "image_url": {
                                        "url": f"data:image/jpeg;base64,{encoded_string}"
                                    }
                                }
                            ]
                        }
                    ],
                    temperature=0.1
                )
                
                # Parse JSON response
                result = response.choices[0].message.content
                import re
                json_str = re.search(r'\{.*\}', result, re.DOTALL)
                if json_str:
                    extracted = json.loads(json_str.group())
                    parsed_data.update({
                        "amount": float(extracted.get('amount', 0)),
                        "merchant": extracted.get('merchant', 'Unknown Merchant'),
                        "date": extracted.get('date', datetime.now().strftime("%Y-%m-%d")),
                        "category": extracted.get('category', 'Uncategorized'),
                        "payment_method": extracted.get('payment_method', 'upi')
                    })
            except Exception as e:
                print(f"Groq API Error: {e}")
                # Fallback to empty form if API fails
        
        return jsonify(parsed_data)

@app.route('/api/expenses/voice', methods=['POST'])
def parse_voice():
    data = request.json
    text = data.get('text', '')
    
    parsed_data = {
        "amount": 0,
        "merchant": "Unknown Merchant",
        "category": "Uncategorized",
        "date": datetime.now().strftime("%Y-%m-%d"),
        "source": "voice",
        "payment_method": "upi"
    }
    
    if groq_client and text:
        try:
            response = groq_client.chat.completions.create(
                model="llama-3.3-70b-versatile",
                messages=[
                    {
                        "role": "system",
                        "content": "You are a financial parsing assistant. Extract amount, merchant, category, and payment method (cash or upi) from the user's speech. If they mention paying cash, return 'cash'. Otherwise return 'upi'. Return ONLY valid JSON with keys: amount (float), merchant (string), category (string), payment_method (string). No markdown, no prose."
                    },
                    {
                        "role": "user",
                        "content": text
                    }
                ],
                temperature=0.1
            )
            
            result = response.choices[0].message.content
            import re
            json_str = re.search(r'\{.*\}', result, re.DOTALL)
            if json_str:
                extracted = json.loads(json_str.group())
                parsed_data.update({
                    "amount": float(extracted.get('amount', 0)),
                    "merchant": extracted.get('merchant', 'Unknown Merchant'),
                    "category": extracted.get('category', 'Uncategorized'),
                    "payment_method": extracted.get('payment_method', 'upi')
                })
        except Exception as e:
            print(f"Groq API Error: {e}")
            
    return jsonify(parsed_data)

@app.route('/api/chat', methods=['POST'])
def chat():
    data = request.json
    history = data.get('history', [])
    
    if not groq_client:
        return jsonify({"response": "AI services are currently unavailable. Please check your API key."})
        
    expenses = load_expenses()
    expenses_json = json.dumps(expenses)
    
    messages = [
        {
            "role": "system",
            "content": f"You are a personal finance insights assistant for the SpendSmart app. Here is the user's current expense data: {expenses_json}. Answer their questions specifically using these numbers. Be concise and direct."
        }
    ]
    messages.extend(history)
    
    try:
        response = groq_client.chat.completions.create(
            model="llama-3.3-70b-versatile",
            messages=messages,
            temperature=0.5
        )
        return jsonify({"response": response.choices[0].message.content})
    except Exception as e:
        print(f"Groq Chat Error: {e}")
        return jsonify({"response": "I'm sorry, I couldn't process your request at the moment."})


@app.route('/api/expenses/batch', methods=['POST'])
def batch_scan():
    if 'receipts' not in request.files:
        return jsonify({"error": "No file part"}), 400
        
    files = request.files.getlist('receipts')
    results = []
    
    contents = [{
        "type": "text", 
        "text": "Extract expenses from these receipt pages. Treat consecutive pages as one receipt if they appear to be continuations. Return a JSON array of objects with keys: amount (float), merchant (string), date (YYYY-MM-DD string), category (string). No markdown, no prose."
    }]
    
    saved_files = []
    
    for file in files:
        if file.filename:
            filename = secure_filename(file.filename)
            base, ext = os.path.splitext(filename)
            filename = f"{base}_{int(datetime.now().timestamp())}_{generate_id()[:8]}{ext}"
            filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
            file.save(filepath)
            saved_files.append(filename)
            
            import base64
            with open(filepath, "rb") as image_file:
                encoded_string = base64.b64encode(image_file.read()).decode('utf-8')
                
            contents.append({
                "type": "image_url",
                "image_url": {
                    "url": f"data:image/jpeg;base64,{encoded_string}"
                }
            })
            
    if groq_client and saved_files:
        try:
            contents[0]["text"] = "Extract expenses from these receipt pages. Treat consecutive pages as one receipt if they appear to be continuations. Return a JSON array of objects with keys: amount (float), merchant (string), date (YYYY-MM-DD string), category (string), payment_method (string: 'cash' or 'upi'). No markdown, no prose."
            response = groq_client.chat.completions.create(
                model="llama-3.2-90b-vision-preview",
                messages=[{"role": "user", "content": contents}],
                temperature=0.1
            )
            
            result = response.choices[0].message.content
            import re
            json_str = re.search(r'\[.*\]', result, re.DOTALL)
            if json_str:
                extracted_list = json.loads(json_str.group())
                for i, extracted in enumerate(extracted_list):
                    img_ref = f"data/receipts/{saved_files[i]}" if i < len(saved_files) else None
                    results.append({
                        "amount": float(extracted.get('amount', 0)),
                        "merchant": extracted.get('merchant', 'Unknown Merchant'),
                        "date": extracted.get('date', datetime.now().strftime("%Y-%m-%d")),
                        "category": extracted.get('category', 'Uncategorized'),
                        "receipt_image": img_ref,
                        "source": "batch_photo",
                        "payment_method": extracted.get('payment_method', 'upi')
                    })
        except Exception as e:
            print(f"Groq API Error in batch: {e}")
            
    return jsonify({"parsed_items": results})

@app.route('/api/export/csv', methods=['GET'])
def export_csv():
    from flask import Response
    import csv
    from io import StringIO
    
    try:
        expenses = load_expenses()
        
        output = StringIO()
        writer = csv.writer(output)
        writer.writerow(['Date', 'Merchant', 'Category', 'Amount', 'Notes'])
        
        for e in expenses:
            writer.writerow([e['date'], e['merchant'], e['category'], e['amount'], e['notes']])
        
        output.seek(0)
        return Response(
            output.getvalue(),
            mimetype='text/csv',
            headers={'Content-Disposition': 'attachment; filename=expenses.csv'}
        )
    except Exception as e:
        print(f"Error in export_csv: {e}")
        return jsonify({"error": "Export failed"}), 500

@app.route('/api/export/json', methods=['GET'])
def export_json():
    try:
        expenses = load_expenses()
        from flask import Response
        return Response(
            json.dumps(expenses, indent=2),
            mimetype='application/json',
            headers={'Content-Disposition': 'attachment; filename=expenses.json'}
        )
    except Exception as e:
        print(f"Error in export_json: {e}")
        return jsonify({"error": "Export failed"}), 500

@app.route('/data/receipts/<path:filename>')
def serve_receipt(filename):
    return send_from_directory(app.config['UPLOAD_FOLDER'], filename)

# Budget Management
BUDGETS_FILE = 'data/budgets.json'
GOALS_FILE = 'data/goals.json'
RECURRING_FILE = 'data/recurring.json'

def load_budgets():
    try:
        with open(BUDGETS_FILE, 'r') as f:
            return json.load(f)
    except:
        return {"cash": {"monthly_limit": 5000}, "upi": {"monthly_limit": 15000}}

def save_budgets(budgets):
    with open(BUDGETS_FILE, 'w') as f:
        json.dump(budgets, f, indent=2)

def load_goals():
    try:
        with open(GOALS_FILE, 'r') as f:
            return json.load(f)
    except:
        return []

def save_goals(goals):
    with open(GOALS_FILE, 'w') as f:
        json.dump(goals, f, indent=2)

def load_recurring():
    try:
        with open(RECURRING_FILE, 'r') as f:
            return json.load(f)
    except:
        return []

def save_recurring(recurring):
    with open(RECURRING_FILE, 'w') as f:
        json.dump(recurring, f, indent=2)

@app.route('/api/budgets', methods=['GET'])
def get_budgets():
    return jsonify(load_budgets())

@app.route('/api/budgets', methods=['POST'])
def update_budgets():
    try:
        data = request.json
        budgets = load_budgets()
        if 'cash' in data:
            budgets['cash'] = {"monthly_limit": float(data['cash'].get('monthly_limit', 5000))}
        if 'upi' in data:
            budgets['upi'] = {"monthly_limit": float(data['upi'].get('monthly_limit', 15000))}
        save_budgets(budgets)
        return jsonify(budgets)
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/budgets/status', methods=['GET'])
def get_budget_status():
    try:
        budgets = load_budgets()
        expenses = load_expenses()
        current_month = datetime.now().strftime("%Y-%m")
        
        cash_spent = sum(e['amount'] for e in expenses if e.get('payment_method') == 'cash' and e['date'].startswith(current_month) and e.get('type') != 'income')
        upi_spent = sum(e['amount'] for e in expenses if e.get('payment_method') == 'upi' and e['date'].startswith(current_month) and e.get('type') != 'income')
        
        status = {
            "cash": {
                "spent": cash_spent,
                "limit": budgets.get('cash', {}).get('monthly_limit', 5000),
                "remaining": max(budgets.get('cash', {}).get('monthly_limit', 5000) - cash_spent, 0),
                "percent_used": min(int((cash_spent / budgets.get('cash', {}).get('monthly_limit', 5000)) * 100), 100) if budgets.get('cash', {}).get('monthly_limit', 5000) > 0 else 0
            },
            "upi": {
                "spent": upi_spent,
                "limit": budgets.get('upi', {}).get('monthly_limit', 15000),
                "remaining": max(budgets.get('upi', {}).get('monthly_limit', 15000) - upi_spent, 0),
                "percent_used": min(int((upi_spent / budgets.get('upi', {}).get('monthly_limit', 15000)) * 100), 100) if budgets.get('upi', {}).get('monthly_limit', 15000) > 0 else 0
            }
        }
        return jsonify(status)
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/summary', methods=['GET'])
def get_summary():
    expenses = load_expenses()
    total_spend = sum(e['amount'] for e in expenses if e.get('type') != 'income')
    total_income = sum(e['amount'] for e in expenses if e.get('type') == 'income')
    
    categories = {}
    for e in expenses:
        if e.get('type') != 'income':
            cat = e['category']
            categories[cat] = categories.get(cat, 0) + e['amount']
    
    months = {}
    for e in expenses:
        if e.get('type') != 'income':
            month = e['date'][:7]
            months[month] = months.get(month, 0) + e['amount']
    
    merchants = {}
    for e in expenses:
        if e.get('type') != 'income':
            m = e['merchant']
            merchants[m] = merchants.get(m, 0) + e['amount']
    
    monthly_category = {}
    for e in expenses:
        if e.get('type') != 'income':
            month = e['date'][:7]
            cat = e['category']
            if month not in monthly_category:
                monthly_category[month] = {}
            monthly_category[month][cat] = monthly_category[month].get(cat, 0) + e['amount']
    
    summary = {
        "total_spend": total_spend,
        "total_income": total_income,
        "net_this_month": total_income - total_spend,
        "estimated_savings": total_spend * 0.15,
        "category_breakdown": categories,
        "monthly_totals": months,
        "monthly_category_totals": monthly_category,
        "top_merchants": dict(sorted(merchants.items(), key=lambda item: item[1], reverse=True)[:5]),
        "count": len(expenses)
    }
    return jsonify(summary)

# Goals API
@app.route('/api/goals', methods=['GET'])
def get_goals():
    return jsonify(load_goals())

@app.route('/api/goals', methods=['POST'])
def create_goal():
    try:
        data = request.json
        goals = load_goals()
        new_goal = {
            "id": generate_id(),
            "name": data.get('name', ''),
            "target_amount": float(data.get('target_amount', 0)),
            "saved_amount": float(data.get('saved_amount', 0)),
            "target_date": data.get('target_date', ''),
            "created_at": datetime.utcnow().isoformat() + "Z"
        }
        goals.append(new_goal)
        save_goals(goals)
        return jsonify(new_goal), 201
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/goals/<goal_id>', methods=['PUT'])
def update_goal(goal_id):
    try:
        data = request.json
        goals = load_goals()
        for goal in goals:
            if goal['id'] == goal_id:
                goal.update({k: v for k, v in data.items() if v is not None})
                if 'target_amount' in data:
                    goal['target_amount'] = float(data['target_amount'])
                if 'saved_amount' in data:
                    goal['saved_amount'] = float(data['saved_amount'])
                save_goals(goals)
                return jsonify(goal)
        return jsonify({"error": "Goal not found"}), 404
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/goals/<goal_id>', methods=['DELETE'])
def delete_goal(goal_id):
    try:
        goals = load_goals()
        goals = [g for g in goals if g['id'] != goal_id]
        save_goals(goals)
        return jsonify({"message": "Goal deleted"})
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# Recurring Bills API
@app.route('/api/recurring', methods=['GET'])
def get_recurring():
    return jsonify(load_recurring())

@app.route('/api/recurring', methods=['POST'])
def create_recurring():
    try:
        data = request.json
        recurring = load_recurring()
        new_item = {
            "id": generate_id(),
            "name": data.get('name', ''),
            "amount": float(data.get('amount', 0)),
            "category": data.get('category', 'Subscriptions'),
            "payment_method": data.get('payment_method', 'upi'),
            "due_day": int(data.get('due_day', 1)),
            "active": True,
            "last_paid": data.get('last_paid', '')
        }
        recurring.append(new_item)
        save_recurring(recurring)
        return jsonify(new_item), 201
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/recurring/<item_id>', methods=['PUT'])
def update_recurring(item_id):
    try:
        data = request.json
        recurring = load_recurring()
        for item in recurring:
            if item['id'] == item_id:
                if 'amount' in data:
                    item['amount'] = float(data['amount'])
                if 'name' in data:
                    item['name'] = data['name']
                if 'category' in data:
                    item['category'] = data['category']
                if 'payment_method' in data:
                    item['payment_method'] = data['payment_method']
                if 'due_day' in data:
                    item['due_day'] = int(data['due_day'])
                if 'active' in data:
                    item['active'] = data['active']
                if 'last_paid' in data:
                    item['last_paid'] = data['last_paid']
                save_recurring(recurring)
                return jsonify(item)
        return jsonify({"error": "Item not found"}), 404
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/recurring/<item_id>', methods=['DELETE'])
def delete_recurring(item_id):
    try:
        recurring = load_recurring()
        recurring = [r for r in recurring if r['id'] != item_id]
        save_recurring(recurring)
        return jsonify({"message": "Item deleted"})
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/recurring/<item_id>/mark-paid', methods=['POST'])
def mark_recurring_paid(item_id):
    try:
        recurring = load_recurring()
        for item in recurring:
            if item['id'] == item_id:
                conn = get_db_connection()
                conn.execute('''
                    INSERT INTO expenses (id, amount, merchant, category, date, notes, receipt_image, source, created_at, payment_method, type)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ''', (
                    generate_id(), item['amount'], item['name'], 
                    item['category'], datetime.now().strftime("%Y-%m-%d"), '',
                    '', 'recurring', datetime.utcnow().isoformat() + "Z",
                    item['payment_method'], 'expense'
                ))
                conn.commit()
                conn.close()
                
                item['last_paid'] = datetime.now().strftime("%Y-%m-%d")
                save_recurring(recurring)
                return jsonify({"message": "Payment recorded"})
        return jsonify({"error": "Item not found"}), 404
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/bills')
def bills_page():
    return render_template('bills.html')

@app.route('/goals')
def goals_page():
    return render_template('goals.html')

# Session / Mode Management
SESSION_FILE = 'data/session.json'

def load_session():
    try:
        with open(SESSION_FILE, 'r') as f:
            return json.load(f)
    except:
        return {}

def save_session(session):
    with open(SESSION_FILE, 'w') as f:
        json.dump(session, f, indent=2)

@app.route('/api/session', methods=['GET'])
def get_session():
    return jsonify(load_session())

@app.route('/api/session', methods=['POST'])
def update_session():
    try:
        data = request.json
        session = load_session()
        session.update(data)
        save_session(session)
        return jsonify(session)
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# Groups / Trips API
GROUPS_FILE = 'data/groups.json'

def load_groups():
    try:
        with open(GROUPS_FILE, 'r') as f:
            return json.load(f)
    except:
        return []

def save_groups(groups):
    with open(GROUPS_FILE, 'w') as f:
        json.dump(groups, f, indent=2)

@app.route('/api/groups', methods=['GET'])
def get_groups():
    return jsonify(load_groups())

@app.route('/api/groups', methods=['POST'])
def create_group():
    try:
        data = request.json
        groups = load_groups()
        new_group = {
            "id": generate_id(),
            "name": data.get('name', ''),
            "expected_budget": float(data.get('expected_budget', 0)),
            "team_head_id": data.get('team_head_id'),
            "members": [],
            "created_at": datetime.utcnow().isoformat() + "Z"
        }
        groups.append(new_group)
        save_groups(groups)
        return jsonify(new_group), 201
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/groups/<group_id>', methods=['GET'])
def get_group(group_id):
    groups = load_groups()
    for g in groups:
        if g['id'] == group_id:
            return jsonify(g)
    return jsonify({"error": "Group not found"}), 404

@app.route('/api/groups/<group_id>', methods=['PUT'])
def update_group(group_id):
    try:
        data = request.json
        groups = load_groups()
        for g in groups:
            if g['id'] == group_id:
                if 'name' in data:
                    g['name'] = data['name']
                if 'expected_budget' in data:
                    g['expected_budget'] = float(data['expected_budget'])
                if 'team_head_id' in data:
                    g['team_head_id'] = data['team_head_id']
                save_groups(groups)
                return jsonify(g)
        return jsonify({"error": "Group not found"}), 404
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/groups/<group_id>/members', methods=['POST'])
def add_member(group_id):
    try:
        data = request.json
        groups = load_groups()
        for g in groups:
            if g['id'] == group_id:
                new_member = {
                    "id": generate_id(),
                    "name": data.get('name', ''),
                    "position": data.get('position', ''),
                    "contact": data.get('contact', '')
                }
                g['members'].append(new_member)
                save_groups(groups)
                return jsonify(new_member), 201
        return jsonify({"error": "Group not found"}), 404
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/groups/<group_id>/members/<member_id>', methods=['DELETE'])
def remove_member(group_id, member_id):
    try:
        groups = load_groups()
        for g in groups:
            if g['id'] == group_id:
                g['members'] = [m for m in g['members'] if m['id'] != member_id]
                save_groups(groups)
                return jsonify({"message": "Member removed"})
        return jsonify({"error": "Group not found"}), 404
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/groups/<group_id>/summary', methods=['GET'])
def group_summary(group_id):
    try:
        groups = load_groups()
        expenses = load_expenses()
        for g in groups:
            if g['id'] == group_id:
                group_expenses = [e for e in expenses if e.get('group_id') == group_id]
                total_spent = sum(e['amount'] for e in group_expenses)
                member_spend = {}
                for e in group_expenses:
                    mid = e.get('spent_by')
                    if mid:
                        member_spend[mid] = member_spend.get(mid, 0) + e['amount']
                return jsonify({
                    "total_spent": total_spent,
                    "expected_budget": g.get('expected_budget', 0),
                    "remaining": max(g.get('expected_budget', 0) - total_spent, 0),
                    "percent_used": min(int((total_spent / g.get('expected_budget', 1)) * 100), 100) if g.get('expected_budget', 0) > 0 else 0,
                    "member_spend": member_spend,
                    "members": g.get('members', [])
                })
        return jsonify({"error": "Group not found"}), 404
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/settings')
def settings_page():
    return render_template('settings.html')

@app.route('/api/reset-data', methods=['POST'])
def reset_data():
    try:
        import os
        
        if os.path.exists('data/expenses.db'):
            os.remove('data/expenses.db')
        
        for f in ['data/expenses.json', 'data/budgets.json', 'data/goals.json', 'data/recurring.json', 'data/groups.json', 'data/session.json']:
            if os.path.exists(f):
                os.remove(f)
        
        init_db()
        return jsonify({"message": "All data reset successfully"})
    except Exception as e:
        return jsonify({"error": str(e)}), 500

if __name__ == '__main__':
    app.run(debug=True, port=5000)
