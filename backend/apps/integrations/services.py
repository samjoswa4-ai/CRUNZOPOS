import os
import json
import csv
import io
from datetime import datetime, date, timedelta
from decimal import Decimal

from django.conf import settings
from django.db.models import Sum, Count, Q
from django.utils import timezone

from apps.business.models import Order, Expense, MenuItem
from apps.integrations.models import SyncLog


class GoogleSheetsService:
    """
    Manages synchronization of CRUNZO financial data, expense ledgers,
    and menu catalogs to Google Sheets.
    
    Supports two live cloud sync providers with fallback to simulation mode:
    1. Google Cloud Service Account (via gspread & google-auth)
    2. Google Apps Script Web App (via HTTP POST Webhook & Secret Token)
    3. Simulation Mode (Offline / Dev Fallback)
    """

    def __init__(self):
        self.service_account_file = os.getenv('GOOGLE_SERVICE_ACCOUNT_FILE')
        self.service_account_json = os.getenv('GOOGLE_SERVICE_ACCOUNT_JSON')
        self.sheet_id = os.getenv('GOOGLE_SHEET_ID')
        self.apps_script_url = os.getenv('GOOGLE_APPS_SCRIPT_URL')
        self.apps_script_secret = os.getenv('GOOGLE_APPS_SCRIPT_SECRET')
        self.client = None
        self._init_client()

    def _init_client(self):
        """Attempts to initialize gspread client with service account credentials."""
        try:
            import gspread

            if self.service_account_json:
                cred_dict = json.loads(self.service_account_json)
                self.client = gspread.service_account_from_dict(cred_dict)
            elif self.service_account_file and os.path.exists(self.service_account_file):
                self.client = gspread.service_account(filename=self.service_account_file)
        except Exception:
            self.client = None

    def has_service_account(self):
        """Returns True if Google Cloud Service Account credentials and Sheet ID are fully configured."""
        return bool(self.client and self.sheet_id)

    def has_apps_script(self):
        """Returns True only if BOTH Apps Script Web App URL and Secret are non-empty strings."""
        url = (self.apps_script_url or '').strip().strip('"').strip("'")
        secret = (self.apps_script_secret or '').strip()
        return bool(url.startswith('http') and secret)

    def get_active_provider(self):
        """
        Strict provider selection hierarchy:
        1. Fully configured Service Account first.
        2. Otherwise, fully configured Apps Script (URL + Secret).
        3. Otherwise, Simulation Mode.
        """
        if self.has_service_account():
            return "service_account"
        if self.has_apps_script():
            return "apps_script"
        return "simulation"

    def is_configured(self):
        """Returns True if any live cloud provider is fully configured."""
        return self.get_active_provider() in ("service_account", "apps_script")

    # -------------------------------------------------------------
    # Non-Destructive Diagnostics
    # -------------------------------------------------------------
    def test_apps_script_connection(self):
        """
        Performs a non-destructive ping diagnostic to the Apps Script Web App.
        Verifies URL availability, redirect chain, and secret authentication
        without modifying any spreadsheet data.
        """
        if not self.has_apps_script():
            return {
                "success": False,
                "error": "Apps Script not fully configured. Both GOOGLE_APPS_SCRIPT_URL and GOOGLE_APPS_SCRIPT_SECRET must be set in .env."
            }

        import requests

        url = self.apps_script_url.strip().strip('"').strip("'")
        secret = self.apps_script_secret.strip()
        payload = {
            "action": "ping",
            "secret": secret
        }

        try:
            response = requests.post(url, json=payload, timeout=15, allow_redirects=True)

            content_type = response.headers.get('content-type', '').lower()
            if 'text/html' in content_type:
                return {
                    "success": False,
                    "error": "Google returned an HTML login redirect. Ensure Web App deployment access is set to 'Anyone'."
                }

            if response.status_code != 200:
                return {
                    "success": False,
                    "error": f"Apps Script returned HTTP status {response.status_code}."
                }

            data = response.json()
            if data.get('status') == 'success' and data.get('message') == 'pong':
                return {
                    "success": True,
                    "message": "Google Apps Script Web App connected and verified.",
                    "spreadsheet_title": data.get("spreadsheet_title", "Google Spreadsheet")
                }
            else:
                return {
                    "success": False,
                    "error": data.get('message', 'Apps Script rejected ping request.')
                }
        except requests.exceptions.Timeout:
            return {
                "success": False,
                "error": "Connection timed out after 15 seconds connecting to Apps Script Web App."
            }
        except Exception as e:
            err_msg = str(e)
            if secret:
                err_msg = err_msg.replace(secret, "[REDACTED]")
            return {
                "success": False,
                "error": f"Failed connecting to Apps Script Web App: {err_msg}"
            }

    # -------------------------------------------------------------
    # Data Preparation Methods
    # -------------------------------------------------------------
    def get_sales_data(self, days=30):
        """
        Fetches daily aggregated sales metrics strictly for DELIVERED orders.
        Returns header list and row data list.
        """
        headers = [
            "Date",
            "Delivered Orders",
            "Gross Sales (₹)",
            "Cost of Goods (COGS ₹)",
            "Gross Profit (₹)",
            "Operating Expenses (₹)",
            "Net Profit (₹)",
            "Net Margin (%)"
        ]

        end_date = timezone.now().date()
        start_date = end_date - timedelta(days=days)

        rows = []
        curr = start_date
        while curr <= end_date:
            curr_str = curr.strftime('%Y-%m-%d')
            day_orders = Order.objects.filter(created_at__date=curr)
            
            delivered_agg = day_orders.filter(status=Order.Status.DELIVERED).aggregate(
                sales=Sum('total_amount'),
                cogs=Sum('total_cost'),
                count=Count('id')
            )
            delivered_count = delivered_agg['count'] or 0
            sales = delivered_agg['sales'] or Decimal('0.00')
            cogs = delivered_agg['cogs'] or Decimal('0.00')
            gross_profit = sales - cogs

            exp_agg = Expense.objects.filter(date=curr).aggregate(total=Sum('amount'))
            expenses = exp_agg['total'] or Decimal('0.00')

            net_profit = gross_profit - expenses
            net_margin = round((net_profit / sales * 100), 2) if sales > 0 else Decimal('0.00')

            # Only include days with business activity, or include today
            if delivered_count > 0 or expenses > 0 or curr == end_date:
                rows.append([
                    curr_str,
                    delivered_count,
                    f"{sales:.2f}",
                    f"{cogs:.2f}",
                    f"{gross_profit:.2f}",
                    f"{expenses:.2f}",
                    f"{net_profit:.2f}",
                    f"{net_margin:.2f}%"
                ])
            curr += timedelta(days=1)

        return headers, rows

    def get_expenses_data(self):
        """
        Fetches all recorded operational expenses.
        Returns header list and row data list.
        """
        headers = [
            "Expense ID",
            "Date",
            "Title",
            "Category",
            "Amount (₹)",
            "Recorded By",
            "Notes"
        ]

        expenses = Expense.objects.select_related('recorded_by').order_by('-date', '-id')
        rows = []
        for exp in expenses:
            rows.append([
                exp.id,
                exp.date.strftime('%Y-%m-%d'),
                exp.title,
                exp.get_category_display(),
                f"{exp.amount:.2f}",
                exp.recorded_by.full_name if exp.recorded_by else "Staff",
                exp.notes or "-"
            ])
        return headers, rows

    def get_menu_data(self):
        """
        Fetches all menu catalog items with pricing and unit margins.
        Returns header list and row data list.
        """
        headers = [
            "Item ID",
            "Item Name",
            "Category",
            "Selling Price (₹)",
            "Cost Price (₹)",
            "Unit Margin (₹)",
            "Margin (%)",
            "Available for Sale"
        ]

        items = MenuItem.objects.all().order_by('category', 'name')
        rows = []
        for it in items:
            margin = it.unit_profit
            pct = round((margin / it.selling_price * 100), 2) if it.selling_price > 0 else Decimal('0.00')
            rows.append([
                it.id,
                it.name,
                it.category,
                f"{it.selling_price:.2f}",
                f"{it.cost_price:.2f}",
                f"{margin:.2f}",
                f"{pct:.2f}%",
                "Yes" if it.is_available else "No"
            ])
        return headers, rows

    # -------------------------------------------------------------
    # Cloud Push Dispatchers
    # -------------------------------------------------------------
    def _push_to_worksheet(self, worksheet_title, headers, rows):
        """
        Pushes data to Google Sheets via Google Cloud Service Account (gspread).
        """
        if not self.has_service_account():
            raise ValueError("Google Service Account credentials or Sheet ID not configured.")

        sh = self.client.open_by_key(self.sheet_id)

        try:
            ws = sh.worksheet(worksheet_title)
            ws.clear()
        except Exception:
            ws = sh.add_worksheet(title=worksheet_title, rows=max(len(rows) + 10, 100), cols=max(len(headers) + 2, 10))

        payload = [headers] + rows
        ws.update(payload, 'A1')
        return sh.title

    def _push_to_apps_script(self, worksheet_title, headers, rows, sync_type="DATA_SYNC"):
        """
        Pushes data to Google Sheets via Google Apps Script Web App (HTTP POST).
        """
        if not self.has_apps_script():
            raise ValueError("Google Apps Script URL and Secret must be configured in .env.")

        import requests

        url = self.apps_script_url.strip().strip('"').strip("'")
        secret = self.apps_script_secret.strip()
        payload = {
            "action": "sync",
            "secret": secret,
            "sync_type": sync_type,
            "worksheet_title": worksheet_title,
            "headers": headers,
            "rows": rows
        }

        try:
            response = requests.post(url, json=payload, timeout=30, allow_redirects=True)

            content_type = response.headers.get('content-type', '').lower()
            if 'text/html' in content_type:
                raise ValueError("Apps Script returned an HTML login redirect. Ensure Web App deployment access is set to 'Anyone'.")

            if response.status_code != 200:
                raise ValueError(f"Apps Script returned HTTP status {response.status_code}.")

            data = response.json()
            if data.get('status') != 'success':
                raise ValueError(data.get('message', 'Apps Script sync failed.'))

            return data.get('spreadsheet_title', 'Google Spreadsheet')
        except Exception as e:
            err_msg = str(e)
            if secret:
                err_msg = err_msg.replace(secret, "[REDACTED]")
            raise RuntimeError(err_msg)

    # -------------------------------------------------------------
    # Synchronization Handlers
    # -------------------------------------------------------------
    def sync_sales(self, user=None):
        """Synchronizes daily sales & P&L breakdown to Google Sheets."""
        headers, rows = self.get_sales_data()
        worksheet_title = "CRUNZO - Daily Sales & P&L"
        provider = self.get_active_provider()

        if provider == "service_account":
            try:
                sheet_title = self._push_to_worksheet(worksheet_title, headers, rows)
                log = SyncLog.objects.create(
                    sync_type=SyncLog.SyncType.SALES_SUMMARY,
                    status=SyncLog.SyncStatus.SUCCESS,
                    rows_synced=len(rows),
                    target_sheet_id=self.sheet_id,
                    target_sheet_name=f"{sheet_title} / {worksheet_title}",
                    details=f"Successfully exported {len(rows)} daily sales records via Service Account.",
                    synced_by=user
                )
                return {
                    "status": "success",
                    "mode": "live",
                    "provider": "service_account",
                    "rows_synced": len(rows),
                    "worksheet": worksheet_title,
                    "log_id": log.id
                }
            except Exception as e:
                err_msg = str(e)
                if self.apps_script_secret:
                    err_msg = err_msg.replace(self.apps_script_secret, "[REDACTED]")
                log = SyncLog.objects.create(
                    sync_type=SyncLog.SyncType.SALES_SUMMARY,
                    status=SyncLog.SyncStatus.FAILED,
                    rows_synced=0,
                    target_sheet_id=self.sheet_id,
                    target_sheet_name=worksheet_title,
                    error_message=err_msg,
                    synced_by=user
                )
                return {
                    "status": "error",
                    "message": f"Failed pushing Sales to Google Sheets: {err_msg}",
                    "log_id": log.id
                }
        elif provider == "apps_script":
            try:
                sheet_title = self._push_to_apps_script(worksheet_title, headers, rows, sync_type="SALES_SUMMARY")
                log = SyncLog.objects.create(
                    sync_type=SyncLog.SyncType.SALES_SUMMARY,
                    status=SyncLog.SyncStatus.SUCCESS,
                    rows_synced=len(rows),
                    target_sheet_name=f"{sheet_title} / {worksheet_title}",
                    details=f"Successfully exported {len(rows)} daily sales records via Apps Script Web App.",
                    synced_by=user
                )
                return {
                    "status": "success",
                    "mode": "live",
                    "provider": "apps_script",
                    "rows_synced": len(rows),
                    "worksheet": worksheet_title,
                    "log_id": log.id
                }
            except Exception as e:
                err_msg = str(e)
                if self.apps_script_secret:
                    err_msg = err_msg.replace(self.apps_script_secret, "[REDACTED]")
                log = SyncLog.objects.create(
                    sync_type=SyncLog.SyncType.SALES_SUMMARY,
                    status=SyncLog.SyncStatus.FAILED,
                    rows_synced=0,
                    target_sheet_name=worksheet_title,
                    error_message=err_msg,
                    synced_by=user
                )
                return {
                    "status": "error",
                    "message": f"Failed pushing Sales to Apps Script: {err_msg}",
                    "log_id": log.id
                }
        else:
            # Simulated mode
            log = SyncLog.objects.create(
                sync_type=SyncLog.SyncType.SALES_SUMMARY,
                status=SyncLog.SyncStatus.SIMULATED,
                rows_synced=len(rows),
                target_sheet_name=worksheet_title,
                details=f"Simulated Sync: Prepared {len(rows)} sales rows (Live cloud credentials not configured in .env).",
                synced_by=user
            )
            return {
                "status": "simulated",
                "mode": "simulation",
                "provider": "simulation",
                "rows_synced": len(rows),
                "worksheet": worksheet_title,
                "preview_sample": rows[:5],
                "log_id": log.id,
                "message": "Sales records compiled in simulation mode."
            }

    def sync_expenses(self, user=None):
        """Synchronizes expense ledger to Google Sheets."""
        headers, rows = self.get_expenses_data()
        worksheet_title = "CRUNZO - Expense Ledger"
        provider = self.get_active_provider()

        if provider == "service_account":
            try:
                sheet_title = self._push_to_worksheet(worksheet_title, headers, rows)
                log = SyncLog.objects.create(
                    sync_type=SyncLog.SyncType.EXPENSES,
                    status=SyncLog.SyncStatus.SUCCESS,
                    rows_synced=len(rows),
                    target_sheet_id=self.sheet_id,
                    target_sheet_name=f"{sheet_title} / {worksheet_title}",
                    details=f"Successfully exported {len(rows)} operational expense records via Service Account.",
                    synced_by=user
                )
                return {
                    "status": "success",
                    "mode": "live",
                    "provider": "service_account",
                    "rows_synced": len(rows),
                    "worksheet": worksheet_title,
                    "log_id": log.id
                }
            except Exception as e:
                err_msg = str(e)
                if self.apps_script_secret:
                    err_msg = err_msg.replace(self.apps_script_secret, "[REDACTED]")
                log = SyncLog.objects.create(
                    sync_type=SyncLog.SyncType.EXPENSES,
                    status=SyncLog.SyncStatus.FAILED,
                    rows_synced=0,
                    target_sheet_id=self.sheet_id,
                    target_sheet_name=worksheet_title,
                    error_message=err_msg,
                    synced_by=user
                )
                return {
                    "status": "error",
                    "message": f"Failed pushing Expenses to Google Sheets: {err_msg}",
                    "log_id": log.id
                }
        elif provider == "apps_script":
            try:
                sheet_title = self._push_to_apps_script(worksheet_title, headers, rows, sync_type="EXPENSES")
                log = SyncLog.objects.create(
                    sync_type=SyncLog.SyncType.EXPENSES,
                    status=SyncLog.SyncStatus.SUCCESS,
                    rows_synced=len(rows),
                    target_sheet_name=f"{sheet_title} / {worksheet_title}",
                    details=f"Successfully exported {len(rows)} operational expense records via Apps Script Web App.",
                    synced_by=user
                )
                return {
                    "status": "success",
                    "mode": "live",
                    "provider": "apps_script",
                    "rows_synced": len(rows),
                    "worksheet": worksheet_title,
                    "log_id": log.id
                }
            except Exception as e:
                err_msg = str(e)
                if self.apps_script_secret:
                    err_msg = err_msg.replace(self.apps_script_secret, "[REDACTED]")
                log = SyncLog.objects.create(
                    sync_type=SyncLog.SyncType.EXPENSES,
                    status=SyncLog.SyncStatus.FAILED,
                    rows_synced=0,
                    target_sheet_name=worksheet_title,
                    error_message=err_msg,
                    synced_by=user
                )
                return {
                    "status": "error",
                    "message": f"Failed pushing Expenses to Apps Script: {err_msg}",
                    "log_id": log.id
                }
        else:
            log = SyncLog.objects.create(
                sync_type=SyncLog.SyncType.EXPENSES,
                status=SyncLog.SyncStatus.SIMULATED,
                rows_synced=len(rows),
                target_sheet_name=worksheet_title,
                details=f"Simulated Sync: Prepared {len(rows)} expense entries (Live cloud credentials not configured in .env).",
                synced_by=user
            )
            return {
                "status": "simulated",
                "mode": "simulation",
                "provider": "simulation",
                "rows_synced": len(rows),
                "worksheet": worksheet_title,
                "preview_sample": rows[:5],
                "log_id": log.id,
                "message": "Expense ledger compiled in simulation mode."
            }

    def sync_menu(self, user=None):
        """Synchronizes Menu catalog to Google Sheets or Apps Script."""
        headers, rows = self.get_menu_data()
        worksheet_title = "CRUNZO - Menu Catalog"
        provider = self.get_active_provider()

        if provider == "service_account":
            try:
                sheet_title = self._push_to_worksheet(worksheet_title, headers, rows)
                log = SyncLog.objects.create(
                    sync_type=SyncLog.SyncType.MENU_CATALOG,
                    status=SyncLog.SyncStatus.SUCCESS,
                    rows_synced=len(rows),
                    target_sheet_id=self.sheet_id,
                    target_sheet_name=f"{sheet_title} / {worksheet_title}",
                    details=f"Successfully exported {len(rows)} menu items via Service Account.",
                    synced_by=user
                )
                return {
                    "status": "success",
                    "mode": "live",
                    "provider": "service_account",
                    "rows_synced": len(rows),
                    "worksheet": worksheet_title,
                    "log_id": log.id
                }
            except Exception as e:
                err_msg = str(e)
                if self.apps_script_secret:
                    err_msg = err_msg.replace(self.apps_script_secret, "[REDACTED]")
                log = SyncLog.objects.create(
                    sync_type=SyncLog.SyncType.MENU_CATALOG,
                    status=SyncLog.SyncStatus.FAILED,
                    rows_synced=0,
                    target_sheet_id=self.sheet_id,
                    target_sheet_name=worksheet_title,
                    error_message=err_msg,
                    synced_by=user
                )
                return {
                    "status": "error",
                    "message": f"Failed pushing Menu Catalog: {err_msg}",
                    "log_id": log.id
                }
        elif provider == "apps_script":
            try:
                sheet_title = self._push_to_apps_script(worksheet_title, headers, rows, sync_type="MENU_CATALOG")
                log = SyncLog.objects.create(
                    sync_type=SyncLog.SyncType.MENU_CATALOG,
                    status=SyncLog.SyncStatus.SUCCESS,
                    rows_synced=len(rows),
                    target_sheet_name=f"{sheet_title} / {worksheet_title}",
                    details=f"Successfully exported {len(rows)} menu items via Apps Script Web App.",
                    synced_by=user
                )
                return {
                    "status": "success",
                    "mode": "live",
                    "provider": "apps_script",
                    "rows_synced": len(rows),
                    "worksheet": worksheet_title,
                    "log_id": log.id
                }
            except Exception as e:
                err_msg = str(e)
                if self.apps_script_secret:
                    err_msg = err_msg.replace(self.apps_script_secret, "[REDACTED]")
                log = SyncLog.objects.create(
                    sync_type=SyncLog.SyncType.MENU_CATALOG,
                    status=SyncLog.SyncStatus.FAILED,
                    rows_synced=0,
                    target_sheet_name=worksheet_title,
                    error_message=err_msg,
                    synced_by=user
                )
                return {
                    "status": "error",
                    "message": f"Failed pushing Menu Catalog to Apps Script: {err_msg}",
                    "log_id": log.id
                }
        else:
            log = SyncLog.objects.create(
                sync_type=SyncLog.SyncType.MENU_CATALOG,
                status=SyncLog.SyncStatus.SIMULATED,
                rows_synced=len(rows),
                target_sheet_name=worksheet_title,
                details=f"Simulated Sync: Prepared {len(rows)} menu items (Live cloud credentials not configured).",
                synced_by=user
            )
            return {
                "status": "simulated",
                "mode": "simulation",
                "provider": "simulation",
                "rows_synced": len(rows),
                "worksheet": worksheet_title,
                "log_id": log.id,
                "message": "Menu catalog compiled in simulation mode."
            }

    def sync_all(self, user=None):
        """
        Synchronizes Sales, Expenses, and Menu Catalog in one run.
        Correctly passes user=user to all sub-syncs.
        Overall status is SUCCESS only if all three succeed without errors.
        """
        sales_res = self.sync_sales(user=user)
        exp_res = self.sync_expenses(user=user)
        menu_res = self.sync_menu(user=user)

        results = [sales_res, exp_res, menu_res]
        failed_syncs = [r for r in results if r.get('status') == 'error']
        simulated_syncs = [r for r in results if r.get('status') == 'simulated']

        total_rows = sum(r.get('rows_synced', 0) for r in results)
        provider = self.get_active_provider()

        if failed_syncs:
            overall_status = SyncLog.SyncStatus.FAILED
            return_status = "error"
            err_details = "; ".join([f"{r.get('worksheet', 'Sync')}: {r.get('message')}" for r in failed_syncs])
            overall_msg = f"Synchronization failed: {err_details}"
        elif simulated_syncs:
            overall_status = SyncLog.SyncStatus.SIMULATED
            return_status = "simulated"
            overall_msg = "Full synchronization completed in simulation mode."
            err_details = None
        else:
            overall_status = SyncLog.SyncStatus.SUCCESS
            return_status = "success"
            overall_msg = "Full synchronization completed successfully across all worksheets."
            err_details = None

        log = SyncLog.objects.create(
            sync_type=SyncLog.SyncType.ALL,
            status=overall_status,
            rows_synced=total_rows,
            target_sheet_id=self.sheet_id if provider == "service_account" else None,
            target_sheet_name="All Worksheets (Sales, Expenses, Menu)",
            details=f"Full sync completed: {sales_res.get('rows_synced', 0)} sales, {exp_res.get('rows_synced', 0)} expenses, {menu_res.get('rows_synced', 0)} menu items.",
            error_message=err_details,
            synced_by=user
        )

        return {
            "status": return_status,
            "mode": "live" if provider in ("service_account", "apps_script") else "simulation",
            "provider": provider,
            "total_rows_synced": total_rows,
            "sales_sync": sales_res,
            "expenses_sync": exp_res,
            "menu_sync": menu_res,
            "log_id": log.id,
            "message": overall_msg
        }

    # -------------------------------------------------------------
    # Direct CSV Export Generator (Offline & Backup)
    # -------------------------------------------------------------
    def generate_csv(self, export_type):
        """
        Generates standard CSV content buffer and default filename.
        Supported types: 'sales', 'expenses', 'menu'.
        """
        buffer = io.StringIO()
        writer = csv.writer(buffer)

        now_str = timezone.now().strftime('%Y%m%d_%H%M')

        if export_type == 'sales':
            headers, rows = self.get_sales_data(days=60)
            filename = f"crunzo_daily_sales_{now_str}.csv"
        elif export_type == 'expenses':
            headers, rows = self.get_expenses_data()
            filename = f"crunzo_expense_ledger_{now_str}.csv"
        elif export_type == 'menu':
            headers, rows = self.get_menu_data()
            filename = f"crunzo_menu_catalog_{now_str}.csv"
        else:
            raise ValueError(f"Unknown export type: {export_type}")

        writer.writerow(headers)
        writer.writerows(rows)

        buffer.seek(0)
        return buffer.getvalue(), filename

    # -------------------------------------------------------------
    # Direct Excel (.xlsx) Export Generator
    # -------------------------------------------------------------
    def generate_excel(self, export_type, start_date=None, end_date=None):
        """
        Generates professionally formatted Excel (.xlsx) workbook and default filename.
        Supported types: 'sales', 'expenses', 'menu'.
        """
        from apps.integrations.excel_services import ExcelExportService

        if export_type == 'sales':
            return ExcelExportService.generate_sales_excel(start_date, end_date)
        elif export_type == 'expenses':
            return ExcelExportService.generate_expenses_excel(start_date, end_date)
        elif export_type == 'menu':
            return ExcelExportService.generate_menu_excel()
        else:
            raise ValueError(f"Unknown export type: {export_type}")
