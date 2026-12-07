import type { DashboardTotals, DealerSummary } from '../types/ledger';
import {
  formatDisplayDate,
  formatINR,
  formatPaymentModeLabel,
  getTodayISO,
} from '../utils/ledgerMath';

interface PrintStatementProps {
  activeDealerSummary: DealerSummary | null;
  allSummaries: DealerSummary[];
  totals: DashboardTotals;
}

export function PrintStatement({
  activeDealerSummary,
  allSummaries,
  totals,
}: PrintStatementProps) {
  const printedOn = formatDisplayDate(getTodayISO());

  if (activeDealerSummary) {
    const { dealer, totalBilled, totalPaid, remainingBalance, rows } = activeDealerSummary;
    return (
      <div className="print-only hidden bg-white text-[#111111]">
        <div className="flex items-start justify-between border-b-2 border-[#111111] pb-3">
          <div>
            <h1 className="font-display text-xl font-bold tracking-tight">
              M.S. Toys &amp; Gifts
            </h1>
            <p className="text-xs text-[#525252]">Dealer Account Statement</p>
          </div>
          <div className="text-right text-xs">
            <p className="font-medium">Statement Date: {printedOn}</p>
            <p className="text-[#525252]">Currency: INR (₹)</p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-4 border-b border-[#D4D4D4] pb-4 text-xs">
          <div>
            <p className="font-semibold text-[#525252]">Dealer / Supplier</p>
            <p className="mt-0.5 text-sm font-bold">{dealer.name}</p>
            {dealer.contactPerson && <p>Contact: {dealer.contactPerson}</p>}
            {dealer.phone && <p>Phone: {dealer.phone}</p>}
            {dealer.cityNotes && <p className="text-[#525252]">{dealer.cityNotes}</p>}
          </div>
          <div className="space-y-1 text-right">
            <p>
              <span className="text-[#525252]">Total Billed: </span>
              <span className="tabular-nums font-semibold">{formatINR(totalBilled)}</span>
            </p>
            <p>
              <span className="text-[#525252]">Total Paid: </span>
              <span className="tabular-nums font-semibold">{formatINR(totalPaid)}</span>
            </p>
            <p className="pt-1 text-sm font-bold">
              <span>Remaining Balance: </span>
              <span className="tabular-nums">{formatINR(remainingBalance)}</span>
            </p>
          </div>
        </div>

        <table className="mt-4 w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[#111111]">
              <th className="py-2 pr-2">Date</th>
              <th className="py-2 px-2">Particulars</th>
              <th className="py-2 px-2 text-right">Bill (+₹)</th>
              <th className="py-2 px-2 text-right">Payment (-₹)</th>
              <th className="py-2 pl-2 text-right">Balance (₹)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E5E5E5]">
            {rows.map((row) => {
              let label = 'Opening Balance';
              let detail = '';

              if (row.kind === 'bill' && row.entry?.type === 'bill') {
                label = row.entry.invoiceNumber
                  ? `Bill #${row.entry.invoiceNumber}`
                  : 'Purchase Bill';
                detail = row.entry.notes;
              } else if (row.kind === 'payment' && row.entry?.type === 'payment') {
                label = `Payment (${formatPaymentModeLabel(row.entry.paymentMode)})`;
                detail = [row.entry.reference, row.entry.notes].filter(Boolean).join(' · ');
              }

              return (
                <tr key={row.id}>
                  <td className="tabular-nums whitespace-nowrap py-2 pr-2 align-top">
                    {formatDisplayDate(row.date)}
                  </td>
                  <td className="py-2 px-2 align-top">
                    <div className="font-medium">{label}</div>
                    {detail && <div className="text-[10px] text-[#525252]">{detail}</div>}
                  </td>
                  <td className="tabular-nums whitespace-nowrap py-2 px-2 text-right align-top">
                    {row.kind !== 'payment' ? formatINR(row.amount) : '—'}
                  </td>
                  <td className="tabular-nums whitespace-nowrap py-2 px-2 text-right align-top">
                    {row.kind === 'payment' ? formatINR(row.amount) : '—'}
                  </td>
                  <td className="tabular-nums whitespace-nowrap py-2 pl-2 text-right align-top font-semibold">
                    {formatINR(row.runningBalance)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <div className="mt-8 flex items-end justify-between border-t border-[#D4D4D4] pt-4 text-[10px] text-[#525252]">
          <p>Generated from M.S. Toys &amp; Gifts — Dealer Ledger</p>
          <p>Authorized Signatory</p>
        </div>
      </div>
    );
  }

  const sorted = [...allSummaries].sort((a, b) => b.remainingBalance - a.remainingBalance);

  return (
    <div className="print-only hidden bg-white text-[#111111]">
      <div className="flex items-start justify-between border-b-2 border-[#111111] pb-3">
        <div>
          <h1 className="font-display text-xl font-bold tracking-tight">M.S. Toys &amp; Gifts</h1>
          <p className="text-xs text-[#525252]">Wholesale Dealer Payables Statement</p>
        </div>
        <div className="text-right text-xs">
          <p className="font-medium">Statement Date: {printedOn}</p>
          <p className="text-[#525252]">Total Dealers: {totals.totalDealersCount}</p>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-4 gap-3 border-b border-[#D4D4D4] pb-4 text-xs">
        <div>
          <p className="text-[#525252]">Total Payable</p>
          <p className="tabular-nums mt-0.5 text-sm font-bold">
            {formatINR(totals.totalRemainingPayable)}
          </p>
        </div>
        <div>
          <p className="text-[#525252]">Total Billed</p>
          <p className="tabular-nums mt-0.5 text-sm font-bold">
            {formatINR(totals.totalBillsAmount)}
          </p>
        </div>
        <div>
          <p className="text-[#525252]">Total Paid</p>
          <p className="tabular-nums mt-0.5 text-sm font-bold">
            {formatINR(totals.totalPaidAmount)}
          </p>
        </div>
        <div>
          <p className="text-[#525252]">Pending Dealers</p>
          <p className="tabular-nums mt-0.5 text-sm font-bold">
            {totals.dealersWithPendingCount} / {totals.totalDealersCount}
          </p>
        </div>
      </div>

      <table className="mt-4 w-full border-collapse text-left text-xs">
        <thead>
          <tr className="border-b border-[#111111]">
            <th className="py-2 pr-2">Dealer Name</th>
            <th className="py-2 px-2">Phone</th>
            <th className="py-2 px-2">Last Activity</th>
            <th className="py-2 px-2 text-right">Total Billed</th>
            <th className="py-2 px-2 text-right">Total Paid</th>
            <th className="py-2 pl-2 text-right">Pending Balance</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#E5E5E5]">
          {sorted.map((s) => (
            <tr key={s.dealer.id}>
              <td className="py-2 pr-2">
                <div className="font-medium">{s.dealer.name}</div>
                {s.dealer.contactPerson && (
                  <div className="text-[10px] text-[#525252]">{s.dealer.contactPerson}</div>
                )}
              </td>
              <td className="tabular-nums whitespace-nowrap py-2 px-2">
                {s.dealer.phone || '—'}
              </td>
              <td className="tabular-nums whitespace-nowrap py-2 px-2">
                {formatDisplayDate(s.lastActivityDate)}
              </td>
              <td className="tabular-nums whitespace-nowrap py-2 px-2 text-right">
                {formatINR(s.totalBilled)}
              </td>
              <td className="tabular-nums whitespace-nowrap py-2 px-2 text-right">
                {formatINR(s.totalPaid)}
              </td>
              <td className="tabular-nums whitespace-nowrap py-2 pl-2 text-right font-semibold">
                {formatINR(s.remainingBalance)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-8 flex items-end justify-between border-t border-[#D4D4D4] pt-4 text-[10px] text-[#525252]">
        <p>Generated from M.S. Toys &amp; Gifts — Dealer Ledger</p>
        <p>Authorized Signatory</p>
      </div>
    </div>
  );
}
