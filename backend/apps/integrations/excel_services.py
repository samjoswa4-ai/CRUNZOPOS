import io
from datetime import datetime, date, timedelta
from decimal import Decimal

from django.db.models import Sum, Count, Q
from django.utils import timezone

from apps.business.models import Order, OrderItem, Expense, MenuItem

import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter


# ==============================================================================
# Theme Styling & Format Constants
# ==============================================================================
NAVY_FILL = PatternFill(start_color="1E3A8A", end_color="1E3A8A", fill_type="solid")
SLATE_FILL = PatternFill(start_color="334155", end_color="334155", fill_type="solid")
PURPLE_FILL = PatternFill(start_color="581C87", end_color="581C87", fill_type="solid")
EMERALD_FILL = PatternFill(start_color="065F46", end_color="065F46", fill_type="solid")

TOTAL_FILL = PatternFill(start_color="F1F5F9", end_color="F1F5F9", fill_type="solid")
DELIVERED_FILL = PatternFill(start_color="ECFDF5", end_color="ECFDF5", fill_type="solid")
PENDING_FILL = PatternFill(start_color="FEFCE8", end_color="FEFCE8", fill_type="solid")
CANCELLED_FILL = PatternFill(start_color="FEF2F2", end_color="FEF2F2", fill_type="solid")

TITLE_FONT = Font(name="Calibri", size=13, bold=True, color="FFFFFF")
WHITE_BOLD_FONT = Font(name="Calibri", size=10, bold=True, color="FFFFFF")
SUBTITLE_FONT = Font(name="Calibri", size=9, italic=True, color="64748B")
REGULAR_FONT = Font(name="Calibri", size=10)
BOLD_FONT = Font(name="Calibri", size=10, bold=True)
TOTAL_FONT = Font(name="Calibri", size=10, bold=True, color="0F172A")

GREEN_FONT = Font(name="Calibri", size=10, bold=True, color="047857")
YELLOW_FONT = Font(name="Calibri", size=10, bold=True, color="B45309")
RED_FONT = Font(name="Calibri", size=10, bold=True, color="B91C1C")

THIN_SIDE = Side(border_style="thin", color="CBD5E1")
DOUBLE_BOTTOM_SIDE = Side(border_style="double", color="334155")
DATA_BORDER = Border(left=THIN_SIDE, right=THIN_SIDE, top=THIN_SIDE, bottom=THIN_SIDE)
TOTAL_BORDER = Border(left=THIN_SIDE, right=THIN_SIDE, top=THIN_SIDE, bottom=DOUBLE_BOTTOM_SIDE)

ALIGN_LEFT = Alignment(horizontal="left", vertical="center")
ALIGN_CENTER = Alignment(horizontal="center", vertical="center")
ALIGN_RIGHT = Alignment(horizontal="right", vertical="center")
ALIGN_TITLE = Alignment(horizontal="center", vertical="center")

FORMAT_CURRENCY = '₹ #,##0.00'
FORMAT_INTEGER = '#,##0'
FORMAT_PERCENT = '0.00%'
FORMAT_DATE = 'yyyy-mm-dd'


def parse_date_range(start_date_str=None, end_date_str=None, default_days=30):
    """Parses optional start_date and end_date strings into date objects."""
    today = timezone.now().date()
    end_date = today
    if end_date_str:
        try:
            end_date = datetime.strptime(end_date_str, '%Y-%m-%d').date()
        except ValueError:
            pass

    start_date = end_date - timedelta(days=default_days)
    if start_date_str:
        try:
            start_date = datetime.strptime(start_date_str, '%Y-%m-%d').date()
        except ValueError:
            pass

    if start_date > end_date:
        start_date, end_date = end_date, start_date

    return start_date, end_date


def auto_fit_columns(ws, min_width=12, max_width=45):
    """Adjusts worksheet column widths based on maximum contents with safety padding."""
    for col in ws.columns:
        col_letter = get_column_letter(col[0].column)
        max_len = 0
        for cell in col:
            val = cell.value
            if val is not None:
                s = str(val)
                # Avoid calculating width based on formulas or merged title text
                if not s.startswith('=') and len(s) < 80:
                    max_len = max(max_len, len(s))
        ws.column_dimensions[col_letter].width = min(max(max_len + 3, min_width), max_width)


# ==============================================================================
# Excel Generator Service
# ==============================================================================
class ExcelExportService:
    """
    Builds structured, professionally styled multi-sheet Excel (.xlsx) workbooks
    for CRUNZO Sales, Expenses, and Menu catalogs.
    """

    @classmethod
    def generate_sales_excel(cls, start_date_str=None, end_date_str=None):
        """
        Generates comprehensive Sales & P&L Excel workbook:
        - Sheet 1: Daily P&L Summary (Delivered Sales, COGS, Gross Profit, Expenses, Net Profit, Margin)
        - Sheet 2: Detailed Orders Register (All Orders, Items Breakdown, Delivered vs Pending/Cancelled)
        """
        start_date, end_date = parse_date_range(start_date_str, end_date_str, default_days=30)
        now_dt = timezone.now()
        now_str = now_dt.strftime('%Y-%m-%d %H:%M')
        file_ts = now_dt.strftime('%Y%m%d_%H%M')

        wb = openpyxl.Workbook()

        # -------------------------------------------------------------
        # WORKSHEET 1: Daily P&L Summary
        # -------------------------------------------------------------
        ws_summary = wb.active
        ws_summary.title = "Daily P&L Summary"
        ws_summary.views.sheetView[0].showGridLines = True

        # Title Block
        ws_summary.merge_cells("A1:J1")
        title_cell = ws_summary["A1"]
        title_cell.value = "CRUNZO FOOD & BEVERAGES — DAILY SALES & P&L SUMMARY"
        title_cell.font = TITLE_FONT
        title_cell.fill = NAVY_FILL
        title_cell.alignment = ALIGN_TITLE
        ws_summary.row_dimensions[1].height = 28

        ws_summary.merge_cells("A2:J2")
        sub_cell = ws_summary["A2"]
        sub_cell.value = f"Reporting Period: {start_date} to {end_date}  |  Generated: {now_str}  |  Currency: INR (₹)  |  Delivered Orders Financial Logic"
        sub_cell.font = SUBTITLE_FONT
        sub_cell.alignment = ALIGN_TITLE
        ws_summary.row_dimensions[2].height = 18
        ws_summary.row_dimensions[3].height = 6

        # Table Headers
        headers = [
            "Date",
            "Delivered Orders",
            "Gross Sales (₹)",
            "Cost of Goods (₹)",
            "Gross Profit (₹)",
            "Operating Expenses (₹)",
            "Net Profit (₹)",
            "Net Margin (%)",
            "Pending Orders",
            "Cancelled Orders"
        ]
        ws_summary.row_dimensions[4].height = 24
        for col_idx, h in enumerate(headers, start=1):
            cell = ws_summary.cell(row=4, column=col_idx, value=h)
            cell.font = WHITE_BOLD_FONT
            cell.fill = SLATE_FILL
            cell.alignment = ALIGN_CENTER
            cell.border = DATA_BORDER

        # Data Rows
        row_idx = 5
        curr = start_date
        while curr <= end_date:
            day_orders = Order.objects.filter(created_at__date=curr)
            
            delivered_agg = day_orders.filter(status=Order.Status.DELIVERED).aggregate(
                sales=Sum('total_amount'),
                cogs=Sum('total_cost'),
                count=Count('id')
            )
            delivered_count = delivered_agg['count'] or 0
            sales = float(delivered_agg['sales'] or 0)
            cogs = float(delivered_agg['cogs'] or 0)

            pending_count = day_orders.filter(status=Order.Status.PENDING).count()
            cancelled_count = day_orders.filter(status=Order.Status.CANCELLED).count()

            exp_agg = Expense.objects.filter(date=curr).aggregate(total=Sum('amount'))
            expenses = float(exp_agg['total'] or 0)

            # Include days with activity, or today
            if delivered_count > 0 or expenses > 0 or pending_count > 0 or cancelled_count > 0 or curr == end_date:
                ws_summary.row_dimensions[row_idx].height = 20
                c_date = ws_summary.cell(row=row_idx, column=1, value=curr.strftime('%Y-%m-%d'))
                c_date.alignment = ALIGN_CENTER
                c_date.border = DATA_BORDER

                c_orders = ws_summary.cell(row=row_idx, column=2, value=delivered_count)
                c_orders.alignment = ALIGN_CENTER
                c_orders.number_format = FORMAT_INTEGER
                c_orders.border = DATA_BORDER

                c_sales = ws_summary.cell(row=row_idx, column=3, value=sales)
                c_sales.alignment = ALIGN_RIGHT
                c_sales.number_format = FORMAT_CURRENCY
                c_sales.border = DATA_BORDER

                c_cogs = ws_summary.cell(row=row_idx, column=4, value=cogs)
                c_cogs.alignment = ALIGN_RIGHT
                c_cogs.number_format = FORMAT_CURRENCY
                c_cogs.border = DATA_BORDER

                # Formula: Gross Profit = Sales - COGS
                c_gp = ws_summary.cell(row=row_idx, column=5, value=f"=C{row_idx}-D{row_idx}")
                c_gp.alignment = ALIGN_RIGHT
                c_gp.number_format = FORMAT_CURRENCY
                c_gp.border = DATA_BORDER

                c_exp = ws_summary.cell(row=row_idx, column=6, value=expenses)
                c_exp.alignment = ALIGN_RIGHT
                c_exp.number_format = FORMAT_CURRENCY
                c_exp.border = DATA_BORDER

                # Formula: Net Profit = Gross Profit - Operating Expenses
                c_np = ws_summary.cell(row=row_idx, column=7, value=f"=E{row_idx}-F{row_idx}")
                c_np.alignment = ALIGN_RIGHT
                c_np.number_format = FORMAT_CURRENCY
                c_np.border = DATA_BORDER

                # Formula: Net Margin % = Net Profit / Sales
                c_nm = ws_summary.cell(row=row_idx, column=8, value=f"=IF(C{row_idx}>0, G{row_idx}/C{row_idx}, 0)")
                c_nm.alignment = ALIGN_RIGHT
                c_nm.number_format = FORMAT_PERCENT
                c_nm.border = DATA_BORDER

                c_pen = ws_summary.cell(row=row_idx, column=9, value=pending_count)
                c_pen.alignment = ALIGN_CENTER
                c_pen.number_format = FORMAT_INTEGER
                c_pen.border = DATA_BORDER

                c_can = ws_summary.cell(row=row_idx, column=10, value=cancelled_count)
                c_can.alignment = ALIGN_CENTER
                c_can.number_format = FORMAT_INTEGER
                c_can.border = DATA_BORDER

                row_idx += 1

            curr += timedelta(days=1)

        last_data_row = row_idx - 1

        # Summary Totals Row
        if last_data_row >= 5:
            ws_summary.row_dimensions[row_idx].height = 22
            tot_label = ws_summary.cell(row=row_idx, column=1, value="TOTAL / SUMMARY")
            tot_label.font = TOTAL_FONT
            tot_label.fill = TOTAL_FILL
            tot_label.alignment = ALIGN_CENTER
            tot_label.border = TOTAL_BORDER

            tot_orders = ws_summary.cell(row=row_idx, column=2, value=f"=SUM(B5:B{last_data_row})")
            tot_orders.font = TOTAL_FONT
            tot_orders.fill = TOTAL_FILL
            tot_orders.alignment = ALIGN_CENTER
            tot_orders.number_format = FORMAT_INTEGER
            tot_orders.border = TOTAL_BORDER

            tot_sales = ws_summary.cell(row=row_idx, column=3, value=f"=SUM(C5:C{last_data_row})")
            tot_sales.font = TOTAL_FONT
            tot_sales.fill = TOTAL_FILL
            tot_sales.alignment = ALIGN_RIGHT
            tot_sales.number_format = FORMAT_CURRENCY
            tot_sales.border = TOTAL_BORDER

            tot_cogs = ws_summary.cell(row=row_idx, column=4, value=f"=SUM(D5:D{last_data_row})")
            tot_cogs.font = TOTAL_FONT
            tot_cogs.fill = TOTAL_FILL
            tot_cogs.alignment = ALIGN_RIGHT
            tot_cogs.number_format = FORMAT_CURRENCY
            tot_cogs.border = TOTAL_BORDER

            tot_gp = ws_summary.cell(row=row_idx, column=5, value=f"=SUM(E5:E{last_data_row})")
            tot_gp.font = TOTAL_FONT
            tot_gp.fill = TOTAL_FILL
            tot_gp.alignment = ALIGN_RIGHT
            tot_gp.number_format = FORMAT_CURRENCY
            tot_gp.border = TOTAL_BORDER

            tot_exp = ws_summary.cell(row=row_idx, column=6, value=f"=SUM(F5:F{last_data_row})")
            tot_exp.font = TOTAL_FONT
            tot_exp.fill = TOTAL_FILL
            tot_exp.alignment = ALIGN_RIGHT
            tot_exp.number_format = FORMAT_CURRENCY
            tot_exp.border = TOTAL_BORDER

            tot_np = ws_summary.cell(row=row_idx, column=7, value=f"=SUM(G5:G{last_data_row})")
            tot_np.font = TOTAL_FONT
            tot_np.fill = TOTAL_FILL
            tot_np.alignment = ALIGN_RIGHT
            tot_np.number_format = FORMAT_CURRENCY
            tot_np.border = TOTAL_BORDER

            tot_nm = ws_summary.cell(row=row_idx, column=8, value=f"=IF(C{row_idx}>0, G{row_idx}/C{row_idx}, 0)")
            tot_nm.font = TOTAL_FONT
            tot_nm.fill = TOTAL_FILL
            tot_nm.alignment = ALIGN_RIGHT
            tot_nm.number_format = FORMAT_PERCENT
            tot_nm.border = TOTAL_BORDER

            tot_pen = ws_summary.cell(row=row_idx, column=9, value=f"=SUM(I5:I{last_data_row})")
            tot_pen.font = TOTAL_FONT
            tot_pen.fill = TOTAL_FILL
            tot_pen.alignment = ALIGN_CENTER
            tot_pen.number_format = FORMAT_INTEGER
            tot_pen.border = TOTAL_BORDER

            tot_can = ws_summary.cell(row=row_idx, column=10, value=f"=SUM(J5:J{last_data_row})")
            tot_can.font = TOTAL_FONT
            tot_can.fill = TOTAL_FILL
            tot_can.alignment = ALIGN_CENTER
            tot_can.number_format = FORMAT_INTEGER
            tot_can.border = TOTAL_BORDER

            ws_summary.auto_filter.ref = f"A4:J{last_data_row}"

        auto_fit_columns(ws_summary)

        # -------------------------------------------------------------
        # WORKSHEET 2: Order Details Register
        # -------------------------------------------------------------
        ws_orders = wb.create_sheet(title="Order Details")
        ws_orders.views.sheetView[0].showGridLines = True

        ws_orders.merge_cells("A1:K1")
        o_title = ws_orders["A1"]
        o_title.value = "CRUNZO FOOD & BEVERAGES — DETAILED ORDERS REGISTER"
        o_title.font = TITLE_FONT
        o_title.fill = NAVY_FILL
        o_title.alignment = ALIGN_TITLE
        ws_orders.row_dimensions[1].height = 28

        ws_orders.merge_cells("A2:K2")
        o_sub = ws_orders["A2"]
        o_sub.value = f"Period: {start_date} to {end_date}  |  Delivered, Pending & Cancelled Orders  |  Historical Snapshots"
        o_sub.font = SUBTITLE_FONT
        o_sub.alignment = ALIGN_TITLE
        ws_orders.row_dimensions[2].height = 18
        ws_orders.row_dimensions[3].height = 6

        order_headers = [
            "Order #",
            "Order Date & Time",
            "Cashier / Staff",
            "Status",
            "Items Ordered",
            "Subtotal (₹)",
            "Discount (₹)",
            "Total Charged (₹)",
            "Total Cost (COGS ₹)",
            "Gross Profit (₹)",
            "Notes"
        ]
        ws_orders.row_dimensions[4].height = 24
        for col_idx, h in enumerate(order_headers, start=1):
            cell = ws_orders.cell(row=4, column=col_idx, value=h)
            cell.font = WHITE_BOLD_FONT
            cell.fill = SLATE_FILL
            cell.alignment = ALIGN_CENTER
            cell.border = DATA_BORDER

        orders = Order.objects.filter(
            created_at__date__gte=start_date,
            created_at__date__lte=end_date
        ).select_related('created_by').prefetch_related('items__menu_item').order_by('-created_at')

        ord_row_idx = 5
        for ord_obj in orders:
            ws_orders.row_dimensions[ord_row_idx].height = 20
            items_str = ", ".join([f"{it.quantity}x {it.menu_item.name}" for it in ord_obj.items.all()]) or "None"

            # Cells
            c_num = ws_orders.cell(row=ord_row_idx, column=1, value=ord_obj.order_number)
            c_num.alignment = ALIGN_CENTER
            c_num.border = DATA_BORDER

            c_time = ws_orders.cell(row=ord_row_idx, column=2, value=ord_obj.created_at.strftime('%Y-%m-%d %H:%M'))
            c_time.alignment = ALIGN_CENTER
            c_time.border = DATA_BORDER

            c_staff = ws_orders.cell(row=ord_row_idx, column=3, value=ord_obj.created_by.full_name if ord_obj.created_by else "Counter Staff")
            c_staff.alignment = ALIGN_LEFT
            c_staff.border = DATA_BORDER

            # Status with color accent
            c_st = ws_orders.cell(row=ord_row_idx, column=4, value=ord_obj.get_status_display())
            c_st.alignment = ALIGN_CENTER
            c_st.border = DATA_BORDER
            if ord_obj.status == Order.Status.DELIVERED:
                c_st.font = GREEN_FONT
                c_st.fill = DELIVERED_FILL
            elif ord_obj.status == Order.Status.PENDING:
                c_st.font = YELLOW_FONT
                c_st.fill = PENDING_FILL
            else:
                c_st.font = RED_FONT
                c_st.fill = CANCELLED_FILL

            c_items = ws_orders.cell(row=ord_row_idx, column=5, value=items_str)
            c_items.alignment = ALIGN_LEFT
            c_items.border = DATA_BORDER

            c_sub = ws_orders.cell(row=ord_row_idx, column=6, value=float(ord_obj.subtotal))
            c_sub.alignment = ALIGN_RIGHT
            c_sub.number_format = FORMAT_CURRENCY
            c_sub.border = DATA_BORDER

            c_disc = ws_orders.cell(row=ord_row_idx, column=7, value=float(ord_obj.discount))
            c_disc.alignment = ALIGN_RIGHT
            c_disc.number_format = FORMAT_CURRENCY
            c_disc.border = DATA_BORDER

            c_tot = ws_orders.cell(row=ord_row_idx, column=8, value=float(ord_obj.total_amount))
            c_tot.alignment = ALIGN_RIGHT
            c_tot.number_format = FORMAT_CURRENCY
            c_tot.border = DATA_BORDER

            c_cst = ws_orders.cell(row=ord_row_idx, column=9, value=float(ord_obj.total_cost))
            c_cst.alignment = ALIGN_RIGHT
            c_cst.number_format = FORMAT_CURRENCY
            c_cst.border = DATA_BORDER

            # Formula for line gross profit
            c_gp = ws_orders.cell(row=ord_row_idx, column=10, value=f"=H{ord_row_idx}-I{ord_row_idx}")
            c_gp.alignment = ALIGN_RIGHT
            c_gp.number_format = FORMAT_CURRENCY
            c_gp.border = DATA_BORDER

            c_notes = ws_orders.cell(row=ord_row_idx, column=11, value=ord_obj.notes or "-")
            c_notes.alignment = ALIGN_LEFT
            c_notes.border = DATA_BORDER

            ord_row_idx += 1

        last_ord_row = ord_row_idx - 1

        if last_ord_row >= 5:
            ws_orders.auto_filter.ref = f"A4:K{last_ord_row}"
            
            # Summary Breakdown Section (Separating Delivered, Pending, Cancelled)
            sum_start_row = last_ord_row + 2
            ws_orders.row_dimensions[sum_start_row].height = 22

            # 1. DELIVERED Orders Totals Row
            ws_orders.merge_cells(f"A{sum_start_row}:G{sum_start_row}")
            deliv_lbl = ws_orders[f"A{sum_start_row}"]
            deliv_lbl.value = "DELIVERED ORDERS TOTALS (Actual Realized Sales & Profit)"
            deliv_lbl.font = TOTAL_FONT
            deliv_lbl.fill = DELIVERED_FILL
            deliv_lbl.alignment = Alignment(horizontal="right", vertical="center")
            deliv_lbl.border = Border(top=THIN_SIDE, bottom=THIN_SIDE, left=THIN_SIDE, right=THIN_SIDE)

            deliv_tot = ws_orders.cell(row=sum_start_row, column=8, value=f'=SUMIF(D5:D{last_ord_row}, "Delivered", H5:H{last_ord_row})')
            deliv_tot.font = TOTAL_FONT
            deliv_tot.fill = DELIVERED_FILL
            deliv_tot.alignment = ALIGN_RIGHT
            deliv_tot.number_format = FORMAT_CURRENCY
            deliv_tot.border = Border(top=THIN_SIDE, bottom=THIN_SIDE, left=THIN_SIDE, right=THIN_SIDE)

            deliv_cogs = ws_orders.cell(row=sum_start_row, column=9, value=f'=SUMIF(D5:D{last_ord_row}, "Delivered", I5:I{last_ord_row})')
            deliv_cogs.font = TOTAL_FONT
            deliv_cogs.fill = DELIVERED_FILL
            deliv_cogs.alignment = ALIGN_RIGHT
            deliv_cogs.number_format = FORMAT_CURRENCY
            deliv_cogs.border = Border(top=THIN_SIDE, bottom=THIN_SIDE, left=THIN_SIDE, right=THIN_SIDE)

            deliv_gp = ws_orders.cell(row=sum_start_row, column=10, value=f'=SUMIF(D5:D{last_ord_row}, "Delivered", J5:J{last_ord_row})')
            deliv_gp.font = TOTAL_FONT
            deliv_gp.fill = DELIVERED_FILL
            deliv_gp.alignment = ALIGN_RIGHT
            deliv_gp.number_format = FORMAT_CURRENCY
            deliv_gp.border = Border(top=THIN_SIDE, bottom=THIN_SIDE, left=THIN_SIDE, right=THIN_SIDE)

            # 2. PENDING Orders Row
            pend_row = sum_start_row + 1
            ws_orders.row_dimensions[pend_row].height = 20
            ws_orders.merge_cells(f"A{pend_row}:G{pend_row}")
            pend_lbl = ws_orders[f"A{pend_row}"]
            pend_lbl.value = "PENDING ORDERS (Awaiting Completion / Payment - Excluded from Sales)"
            pend_lbl.font = BOLD_FONT
            pend_lbl.fill = PENDING_FILL
            pend_lbl.alignment = Alignment(horizontal="right", vertical="center")
            pend_lbl.border = Border(top=THIN_SIDE, bottom=THIN_SIDE, left=THIN_SIDE, right=THIN_SIDE)

            pend_val = ws_orders.cell(row=pend_row, column=8, value=f'=SUMIF(D5:D{last_ord_row}, "Pending", H5:H{last_ord_row})')
            pend_val.font = BOLD_FONT
            pend_val.fill = PENDING_FILL
            pend_val.alignment = ALIGN_RIGHT
            pend_val.number_format = FORMAT_CURRENCY
            pend_val.border = Border(top=THIN_SIDE, bottom=THIN_SIDE, left=THIN_SIDE, right=THIN_SIDE)

            # 3. CANCELLED Orders Row
            canc_row = sum_start_row + 2
            ws_orders.row_dimensions[canc_row].height = 20
            ws_orders.merge_cells(f"A{canc_row}:G{canc_row}")
            canc_lbl = ws_orders[f"A{canc_row}"]
            canc_lbl.value = "CANCELLED ORDERS (Voided - Excluded from Sales)"
            canc_lbl.font = BOLD_FONT
            canc_lbl.fill = CANCELLED_FILL
            canc_lbl.alignment = Alignment(horizontal="right", vertical="center")
            canc_lbl.border = Border(top=THIN_SIDE, bottom=THIN_SIDE, left=THIN_SIDE, right=THIN_SIDE)

            canc_val = ws_orders.cell(row=canc_row, column=8, value=f'=SUMIF(D5:D{last_ord_row}, "Cancelled", H5:H{last_ord_row})')
            canc_val.font = BOLD_FONT
            canc_val.fill = CANCELLED_FILL
            canc_val.alignment = ALIGN_RIGHT
            canc_val.number_format = FORMAT_CURRENCY
            canc_val.border = Border(top=THIN_SIDE, bottom=THIN_SIDE, left=THIN_SIDE, right=THIN_SIDE)

        auto_fit_columns(ws_orders)

        buffer = io.BytesIO()
        wb.save(buffer)
        buffer.seek(0)
        filename = f"crunzo_sales_report_{file_ts}.xlsx"
        return buffer.getvalue(), filename

    @classmethod
    def generate_expenses_excel(cls, start_date_str=None, end_date_str=None):
        """
        Generates comprehensive Operational Expenses Excel workbook:
        - Sheet 1: Expense Ledger (Itemized operational expenses)
        - Sheet 2: Category Breakdown (Categorical summary & percentage of total)
        """
        start_date, end_date = parse_date_range(start_date_str, end_date_str, default_days=60)
        now_dt = timezone.now()
        now_str = now_dt.strftime('%Y-%m-%d %H:%M')
        file_ts = now_dt.strftime('%Y%m%d_%H%M')

        wb = openpyxl.Workbook()

        # -------------------------------------------------------------
        # WORKSHEET 1: Expense Ledger
        # -------------------------------------------------------------
        ws_ledger = wb.active
        ws_ledger.title = "Expense Ledger"
        ws_ledger.views.sheetView[0].showGridLines = True

        ws_ledger.merge_cells("A1:G1")
        title_cell = ws_ledger["A1"]
        title_cell.value = "CRUNZO FOOD & BEVERAGES — OPERATIONAL EXPENSE LEDGER"
        title_cell.font = TITLE_FONT
        title_cell.fill = PURPLE_FILL
        title_cell.alignment = ALIGN_TITLE
        ws_ledger.row_dimensions[1].height = 28

        ws_ledger.merge_cells("A2:G2")
        sub_cell = ws_ledger["A2"]
        sub_cell.value = f"Period: {start_date} to {end_date}  |  Generated: {now_str}  |  Currency: INR (₹)"
        sub_cell.font = SUBTITLE_FONT
        sub_cell.alignment = ALIGN_TITLE
        ws_ledger.row_dimensions[2].height = 18
        ws_ledger.row_dimensions[3].height = 6

        headers = [
            "Expense ID",
            "Date",
            "Expense Title",
            "Category",
            "Amount (₹)",
            "Recorded By",
            "Notes / Reference"
        ]
        ws_ledger.row_dimensions[4].height = 24
        for col_idx, h in enumerate(headers, start=1):
            cell = ws_ledger.cell(row=4, column=col_idx, value=h)
            cell.font = WHITE_BOLD_FONT
            cell.fill = PURPLE_FILL
            cell.alignment = ALIGN_CENTER
            cell.border = DATA_BORDER

        expenses = Expense.objects.filter(
            date__gte=start_date,
            date__lte=end_date
        ).select_related('recorded_by').order_by('-date', '-id')

        row_idx = 5
        for exp in expenses:
            ws_ledger.row_dimensions[row_idx].height = 20
            
            c_id = ws_ledger.cell(row=row_idx, column=1, value=exp.id)
            c_id.alignment = ALIGN_CENTER
            c_id.number_format = FORMAT_INTEGER
            c_id.border = DATA_BORDER

            c_date = ws_ledger.cell(row=row_idx, column=2, value=exp.date.strftime('%Y-%m-%d'))
            c_date.alignment = ALIGN_CENTER
            c_date.border = DATA_BORDER

            c_title = ws_ledger.cell(row=row_idx, column=3, value=exp.title)
            c_title.alignment = ALIGN_LEFT
            c_title.border = DATA_BORDER

            c_cat = ws_ledger.cell(row=row_idx, column=4, value=exp.get_category_display())
            c_cat.alignment = ALIGN_LEFT
            c_cat.border = DATA_BORDER

            c_amt = ws_ledger.cell(row=row_idx, column=5, value=float(exp.amount))
            c_amt.alignment = ALIGN_RIGHT
            c_amt.number_format = FORMAT_CURRENCY
            c_amt.border = DATA_BORDER

            c_rec = ws_ledger.cell(row=row_idx, column=6, value=exp.recorded_by.full_name if exp.recorded_by else "Staff")
            c_rec.alignment = ALIGN_LEFT
            c_rec.border = DATA_BORDER

            c_notes = ws_ledger.cell(row=row_idx, column=7, value=exp.notes or "-")
            c_notes.alignment = ALIGN_LEFT
            c_notes.border = DATA_BORDER

            row_idx += 1

        last_data_row = row_idx - 1

        if last_data_row >= 5:
            ws_ledger.row_dimensions[row_idx].height = 22
            ws_ledger.merge_cells(f"A{row_idx}:D{row_idx}")
            tot_lbl = ws_ledger[f"A{row_idx}"]
            tot_lbl.value = "TOTAL OPERATIONAL EXPENSES"
            tot_lbl.font = TOTAL_FONT
            tot_lbl.fill = TOTAL_FILL
            tot_lbl.alignment = Alignment(horizontal="right", vertical="center")
            tot_lbl.border = TOTAL_BORDER

            tot_amt = ws_ledger.cell(row=row_idx, column=5, value=f"=SUM(E5:E{last_data_row})")
            tot_amt.font = TOTAL_FONT
            tot_amt.fill = TOTAL_FILL
            tot_amt.alignment = ALIGN_RIGHT
            tot_amt.number_format = FORMAT_CURRENCY
            tot_amt.border = TOTAL_BORDER

            ws_ledger.auto_filter.ref = f"A4:G{last_data_row}"

        auto_fit_columns(ws_ledger)

        # -------------------------------------------------------------
        # WORKSHEET 2: Category Breakdown
        # -------------------------------------------------------------
        ws_cat = wb.create_sheet(title="Category Breakdown")
        ws_cat.views.sheetView[0].showGridLines = True

        ws_cat.merge_cells("A1:D1")
        c_title = ws_cat["A1"]
        c_title.value = "OPERATIONAL EXPENSES BY CATEGORY"
        c_title.font = TITLE_FONT
        c_title.fill = PURPLE_FILL
        c_title.alignment = ALIGN_TITLE
        ws_cat.row_dimensions[1].height = 28

        ws_cat.merge_cells("A2:D2")
        c_sub = ws_cat["A2"]
        c_sub.value = f"Period: {start_date} to {end_date}  |  Expense Allocation Summary"
        c_sub.font = SUBTITLE_FONT
        c_sub.alignment = ALIGN_TITLE
        ws_cat.row_dimensions[2].height = 18
        ws_cat.row_dimensions[3].height = 6

        cat_headers = ["Category", "Expense Entries", "Total Amount (₹)", "% of Total Expenses"]
        ws_cat.row_dimensions[4].height = 24
        for col_idx, h in enumerate(cat_headers, start=1):
            cell = ws_cat.cell(row=4, column=col_idx, value=h)
            cell.font = WHITE_BOLD_FONT
            cell.fill = PURPLE_FILL
            cell.alignment = ALIGN_CENTER
            cell.border = DATA_BORDER

        cat_row_idx = 5
        for cat_choice in Expense.Category.choices:
            cat_code = cat_choice[0]
            cat_name = cat_choice[1]
            cat_qs = expenses.filter(category=cat_code)
            count = cat_qs.count()
            amount = float(cat_qs.aggregate(total=Sum('amount'))['total'] or 0)

            ws_cat.row_dimensions[cat_row_idx].height = 20
            
            c_name = ws_cat.cell(row=cat_row_idx, column=1, value=cat_name)
            c_name.alignment = ALIGN_LEFT
            c_name.border = DATA_BORDER

            c_cnt = ws_cat.cell(row=cat_row_idx, column=2, value=count)
            c_cnt.alignment = ALIGN_CENTER
            c_cnt.number_format = FORMAT_INTEGER
            c_cnt.border = DATA_BORDER

            c_val = ws_cat.cell(row=cat_row_idx, column=3, value=amount)
            c_val.alignment = ALIGN_RIGHT
            c_val.number_format = FORMAT_CURRENCY
            c_val.border = DATA_BORDER

            # Formula for percentage of total
            c_pct = ws_cat.cell(row=cat_row_idx, column=4, value=f"=IF(C$11>0, C{cat_row_idx}/C$11, 0)")
            c_pct.alignment = ALIGN_RIGHT
            c_pct.number_format = FORMAT_PERCENT
            c_pct.border = DATA_BORDER

            cat_row_idx += 1

        last_cat_row = cat_row_idx - 1

        # Category Totals Row
        ws_cat.row_dimensions[cat_row_idx].height = 22
        t_label = ws_cat.cell(row=cat_row_idx, column=1, value="TOTAL")
        t_label.font = TOTAL_FONT
        t_label.fill = TOTAL_FILL
        t_label.alignment = ALIGN_LEFT
        t_label.border = TOTAL_BORDER

        t_cnt = ws_cat.cell(row=cat_row_idx, column=2, value=f"=SUM(B5:B{last_cat_row})")
        t_cnt.font = TOTAL_FONT
        t_cnt.fill = TOTAL_FILL
        t_cnt.alignment = ALIGN_CENTER
        t_cnt.number_format = FORMAT_INTEGER
        t_cnt.border = TOTAL_BORDER

        t_val = ws_cat.cell(row=cat_row_idx, column=3, value=f"=SUM(C5:C{last_cat_row})")
        t_val.font = TOTAL_FONT
        t_val.fill = TOTAL_FILL
        t_val.alignment = ALIGN_RIGHT
        t_val.number_format = FORMAT_CURRENCY
        t_val.border = TOTAL_BORDER

        t_pct = ws_cat.cell(row=cat_row_idx, column=4, value=f"=SUM(D5:D{last_cat_row})")
        t_pct.font = TOTAL_FONT
        t_pct.fill = TOTAL_FILL
        t_pct.alignment = ALIGN_RIGHT
        t_pct.number_format = FORMAT_PERCENT
        t_pct.border = TOTAL_BORDER

        auto_fit_columns(ws_cat)

        buffer = io.BytesIO()
        wb.save(buffer)
        buffer.seek(0)
        filename = f"crunzo_expense_ledger_{file_ts}.xlsx"
        return buffer.getvalue(), filename

    @classmethod
    def generate_menu_excel(cls):
        """
        Generates Menu Catalog Excel workbook:
        - Sheet 1: Menu Catalog (Item pricing, COGS, unit profit margins, availability status)
        """
        now_dt = timezone.now()
        now_str = now_dt.strftime('%Y-%m-%d %H:%M')
        file_ts = now_dt.strftime('%Y%m%d_%H%M')

        wb = openpyxl.Workbook()

        ws = wb.active
        ws.title = "Menu Catalog"
        ws.views.sheetView[0].showGridLines = True

        ws.merge_cells("A1:I1")
        title_cell = ws["A1"]
        title_cell.value = "CRUNZO FOOD & BEVERAGES — MENU CATALOG & UNIT MARGINS"
        title_cell.font = TITLE_FONT
        title_cell.fill = EMERALD_FILL
        title_cell.alignment = ALIGN_TITLE
        ws.row_dimensions[1].height = 28

        ws.merge_cells("A2:I2")
        sub_cell = ws["A2"]
        sub_cell.value = f"Generated: {now_str}  |  Current Selling Prices & Cost of Goods Sold (COGS)  |  Currency: INR (₹)"
        sub_cell.font = SUBTITLE_FONT
        sub_cell.alignment = ALIGN_TITLE
        ws.row_dimensions[2].height = 18
        ws.row_dimensions[3].height = 6

        headers = [
            "Item ID",
            "Item Name",
            "Category",
            "Selling Price (₹)",
            "Cost Price / COGS (₹)",
            "Unit Margin (₹)",
            "Margin (%)",
            "Available in POS",
            "Last Updated"
        ]
        ws.row_dimensions[4].height = 24
        for col_idx, h in enumerate(headers, start=1):
            cell = ws.cell(row=4, column=col_idx, value=h)
            cell.font = WHITE_BOLD_FONT
            cell.fill = EMERALD_FILL
            cell.alignment = ALIGN_CENTER
            cell.border = DATA_BORDER

        items = MenuItem.objects.all().order_by('category', 'name')

        row_idx = 5
        for it in items:
            ws.row_dimensions[row_idx].height = 20

            c_id = ws.cell(row=row_idx, column=1, value=it.id)
            c_id.alignment = ALIGN_CENTER
            c_id.number_format = FORMAT_INTEGER
            c_id.border = DATA_BORDER

            c_name = ws.cell(row=row_idx, column=2, value=it.name)
            c_name.alignment = ALIGN_LEFT
            c_name.border = DATA_BORDER

            c_cat = ws.cell(row=row_idx, column=3, value=it.category)
            c_cat.alignment = ALIGN_LEFT
            c_cat.border = DATA_BORDER

            c_sp = ws.cell(row=row_idx, column=4, value=float(it.selling_price))
            c_sp.alignment = ALIGN_RIGHT
            c_sp.number_format = FORMAT_CURRENCY
            c_sp.border = DATA_BORDER

            c_cp = ws.cell(row=row_idx, column=5, value=float(it.cost_price))
            c_cp.alignment = ALIGN_RIGHT
            c_cp.number_format = FORMAT_CURRENCY
            c_cp.border = DATA_BORDER

            # Formula: Unit Margin = Selling Price - Cost Price
            c_um = ws.cell(row=row_idx, column=6, value=f"=D{row_idx}-E{row_idx}")
            c_um.alignment = ALIGN_RIGHT
            c_um.number_format = FORMAT_CURRENCY
            c_um.border = DATA_BORDER

            # Formula: Margin % = Unit Margin / Selling Price
            c_mp = ws.cell(row=row_idx, column=7, value=f"=IF(D{row_idx}>0, F{row_idx}/D{row_idx}, 0)")
            c_mp.alignment = ALIGN_RIGHT
            c_mp.number_format = FORMAT_PERCENT
            c_mp.border = DATA_BORDER

            c_av = ws.cell(row=row_idx, column=8, value="Yes" if it.is_available else "No")
            c_av.alignment = ALIGN_CENTER
            c_av.border = DATA_BORDER
            c_av.font = GREEN_FONT if it.is_available else RED_FONT

            c_up = ws.cell(row=row_idx, column=9, value=it.updated_at.strftime('%Y-%m-%d'))
            c_up.alignment = ALIGN_CENTER
            c_up.border = DATA_BORDER

            row_idx += 1

        last_item_row = row_idx - 1

        if last_item_row >= 5:
            ws.auto_filter.ref = f"A4:I{last_item_row}"

            # Summary Averages Row
            sum_row = last_item_row + 2
            ws.row_dimensions[sum_row].height = 22
            ws.merge_cells(f"A{sum_row}:C{sum_row}")
            avg_lbl = ws[f"A{sum_row}"]
            avg_lbl.value = "CATALOG AVERAGES"
            avg_lbl.font = TOTAL_FONT
            avg_lbl.fill = TOTAL_FILL
            avg_lbl.alignment = Alignment(horizontal="right", vertical="center")
            avg_lbl.border = TOTAL_BORDER

            avg_sp = ws.cell(row=sum_row, column=4, value=f"=AVERAGE(D5:D{last_item_row})")
            avg_sp.font = TOTAL_FONT
            avg_sp.fill = TOTAL_FILL
            avg_sp.alignment = ALIGN_RIGHT
            avg_sp.number_format = FORMAT_CURRENCY
            avg_sp.border = TOTAL_BORDER

            avg_cp = ws.cell(row=sum_row, column=5, value=f"=AVERAGE(E5:E{last_item_row})")
            avg_cp.font = TOTAL_FONT
            avg_cp.fill = TOTAL_FILL
            avg_cp.alignment = ALIGN_RIGHT
            avg_cp.number_format = FORMAT_CURRENCY
            avg_cp.border = TOTAL_BORDER

            avg_um = ws.cell(row=sum_row, column=6, value=f"=AVERAGE(F5:F{last_item_row})")
            avg_um.font = TOTAL_FONT
            avg_um.fill = TOTAL_FILL
            avg_um.alignment = ALIGN_RIGHT
            avg_um.number_format = FORMAT_CURRENCY
            avg_um.border = TOTAL_BORDER

            avg_mp = ws.cell(row=sum_row, column=7, value=f"=IF(D{sum_row}>0, F{sum_row}/D{sum_row}, 0)")
            avg_mp.font = TOTAL_FONT
            avg_mp.fill = TOTAL_FILL
            avg_mp.alignment = ALIGN_RIGHT
            avg_mp.number_format = FORMAT_PERCENT
            avg_mp.border = TOTAL_BORDER

        auto_fit_columns(ws)

        buffer = io.BytesIO()
        wb.save(buffer)
        buffer.seek(0)
        filename = f"crunzo_menu_catalog_{file_ts}.xlsx"
        return buffer.getvalue(), filename
