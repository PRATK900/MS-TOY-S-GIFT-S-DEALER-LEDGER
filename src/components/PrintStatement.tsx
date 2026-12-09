import type { DashboardTotals, DealerSummary } from '../types/ledger';
import {
  formatDisplayDate,
  formatINR,
  formatPaymentModeLabel,
  getTodayISO,
} from '../utils/ledgerMath';
import { BRAND_LOGO_PATH, type PdfPageSize } from '../utils/statementExport';

interface PrintStatementProps {
  activeDealerSummary: DealerSummary | null;
  allSummaries: DealerSummary[];
  totals: DashboardTotals;
  pageSize: PdfPageSize;
}

export function PrintStatement({
  activeDealerSummary,
  allSummaries,
  totals,
  pageSize,
}: PrintStatementProps) {
  const printedOn = formatDisplayDate(getTodayISO());
  const isA5 = pageSize === 'A5';
  const pageRule = `@media print { @page { size: ${pageSize} portrait; margin: ${
    isA5 ? '9mm' : '14mm'
  }; } }`;

  if (activeDealerSummary) {
    const { dealer, totalBilled, totalPaid, remainingBalance, rows } = activeDealerSummary;
    return (
      <div className={`print-only bg-white text-[#132238] ${isA5 ? 'text-[10px]' : 'text-[11px]'}`}>
        <style>{pageRule}</style>
        <div
          className={`flex items-start justify-between border-b-2 border-[#16263F] ${
            isA5 ? 'pb-2.5' : 'pb-3.5'
          }`}
        >
          <div>
            <img
              src={BRAND_LOGO_PATH}
              alt="M.S. Toys & Gifts"
              loading="eager"
              decoding="sync"
              referrerPolicy="no-referrer"
              className={`w-auto object-contain object-left ${
                isA5 ? 'h-[26px] max-w-[165px]' : 'h-[34px] max-w-[215px]'
              }`}
            />
            <p className={`mt-1 font-medium text-[#60728B] ${isA5 ? 'text-[10px]' : 'text-xs'}`}>
              Dealer Account Statement
            </p>
          </div>
          <div className={`text-right ${isA5 ? 'text-[10px]' : 'text-xs'}`}>
            <p className="font-semibold text-[#132238]">Statement Date: {printedOn}</p>
            <p className="text-[#60728B]">Currency: INR (₹) · {pageSize}</p>
          </div>
        </div>

        <div
          className={`print-avoid-break grid grid-cols-2 rounded-xl border border-[#ECE7DA] bg-[#FAF8F2] ${
            isA5 ? 'mt-3 gap-2.5 p-2.5 text-[10px]' : 'mt-4 gap-4 p-3.5 text-xs'
          }`}
        >
          <div>
            <p className="font-semibold text-[#60728B]">Dealer / Supplier</p>
            <p className={`font-display mt-0.5 font-bold text-[#132238] ${isA5 ? 'text-xs' : 'text-sm'}`}>
              {dealer.name}
            </p>
            {dealer.contactPerson && <p className="text-[#4B5E78]">Contact: {dealer.contactPerson}</p>}
            {dealer.phone && <p className="text-[#4B5E78]">Phone: {dealer.phone}</p>}
            {dealer.cityNotes && <p className="text-[#60728B]">{dealer.cityNotes}</p>}
          </div>
          <div className="space-y-1 text-right">
            <p>
              <span className="text-[#60728B]">Total Billed: </span>
              <span className="tabular-nums font-semibold text-[#132238]">
                {formatINR(totalBilled)}
              </span>
            </p>
            <p>
              <span className="text-[#60728B]">Total Paid: </span>
              <span className="tabular-nums font-semibold text-[#059669]">
                {formatINR(totalPaid)}
              </span>
            </p>
            <p className={`pt-1 font-bold ${isA5 ? 'text-xs' : 'text-sm'}`}>
              <span>Remaining Balance: </span>
              <span
                className={`tabular-nums ${
                  remainingBalance > 0.005 ? 'text-[#DC264B]' : 'text-[#059669]'
                }`}
              >
                {formatINR(remainingBalance)}
              </span>
            </p>
          </div>
        </div>

        <table className={`w-full border-collapse text-left ${isA5 ? 'mt-3 text-[9.5px]' : 'mt-4 text-xs'}`}>
          <thead>
            <tr className="border-b border-[#16263F] text-[#5A6B82]">
              <th className={isA5 ? 'py-1.5 pr-1.5' : 'py-2 pr-2'}>Date</th>
              <th className={isA5 ? 'py-1.5 px-1.5' : 'py-2 px-2'}>Particulars</th>
              <th className={`text-right ${isA5 ? 'py-1.5 px-1.5' : 'py-2 px-2'}`}>Bill (+₹)</th>
              <th className={`text-right ${isA5 ? 'py-1.5 px-1.5' : 'py-2 px-2'}`}>Payment (-₹)</th>
              <th className={`text-right ${isA5 ? 'py-1.5 pl-1.5' : 'py-2 pl-2'}`}>Balance (₹)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2ECF7]">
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
                  <td
                    className={`tabular-nums whitespace-nowrap align-top text-[#5A6B82] ${
                      isA5 ? 'py-1.5 pr-1.5' : 'py-2 pr-2'
                    }`}
                  >
                    {formatDisplayDate(row.date)}
                  </td>
                  <td className={isA5 ? 'py-1.5 px-1.5 align-top' : 'py-2 px-2 align-top'}>
                    <div className="font-semibold text-[#132238]">{label}</div>
                    {detail && (
                      <div className={`text-[#60728B] ${isA5 ? 'text-[8.5px]' : 'text-[10px]'}`}>
                        {detail}
                      </div>
                    )}
                  </td>
                  <td
                    className={`tabular-nums whitespace-nowrap text-right align-top text-[#DC264B] ${
                      isA5 ? 'py-1.5 px-1.5' : 'py-2 px-2'
                    }`}
                  >
                    {row.kind !== 'payment' ? formatINR(row.amount) : '—'}
                  </td>
                  <td
                    className={`tabular-nums whitespace-nowrap text-right align-top text-[#059669] ${
                      isA5 ? 'py-1.5 px-1.5' : 'py-2 px-2'
                    }`}
                  >
                    {row.kind === 'payment' ? formatINR(row.amount) : '—'}
                  </td>
                  <td
                    className={`tabular-nums whitespace-nowrap text-right align-top font-semibold text-[#132238] ${
                      isA5 ? 'py-1.5 pl-1.5' : 'py-2 pl-2'
                    }`}
                  >
                    {formatINR(row.runningBalance)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <div
          className={`flex items-end justify-between border-t border-[#E2ECF7] text-[#60728B] ${
            isA5 ? 'mt-5 pt-2.5 text-[9px]' : 'mt-8 pt-4 text-[10px]'
          }`}
        >
          <p>Generated from M.S. Toys &amp; Gifts — Dealer Ledger</p>
          <p>Authorized Signatory</p>
        </div>
      </div>
    );
  }

  const sorted = [...allSummaries].sort((a, b) => b.remainingBalance - a.remainingBalance);

  return (
    <div className={`print-only bg-white text-[#132238] ${isA5 ? 'text-[10px]' : 'text-[11px]'}`}>
      <style>{pageRule}</style>
      <div
        className={`flex items-start justify-between border-b-2 border-[#16263F] ${
          isA5 ? 'pb-2.5' : 'pb-3.5'
        }`}
      >
        <div>
          <img
            src={BRAND_LOGO_PATH}
            alt="M.S. Toys & Gifts"
            loading="eager"
            decoding="sync"
            referrerPolicy="no-referrer"
            className={`w-auto object-contain object-left ${
              isA5 ? 'h-[26px] max-w-[165px]' : 'h-[34px] max-w-[215px]'
            }`}
          />
          <p className={`mt-1 font-medium text-[#60728B] ${isA5 ? 'text-[10px]' : 'text-xs'}`}>
            Wholesale Dealer Payables Statement
          </p>
        </div>
        <div className={`text-right ${isA5 ? 'text-[10px]' : 'text-xs'}`}>
          <p className="font-semibold text-[#132238]">Statement Date: {printedOn}</p>
          <p className="text-[#60728B]">
            Total Dealers: {totals.totalDealersCount} · {pageSize}
          </p>
        </div>
      </div>

      <div
        className={`print-avoid-break grid rounded-xl border border-[#ECE7DA] bg-[#FAF8F2] ${
          isA5
            ? 'mt-3 grid-cols-2 gap-2.5 p-2.5 text-[10px]'
            : 'mt-4 grid-cols-4 gap-3 p-3.5 text-xs'
        }`}
      >
        <div>
          <p className="text-[#60728B]">Total Payable</p>
          <p className={`tabular-nums mt-0.5 font-bold text-[#DC264B] ${isA5 ? 'text-xs' : 'text-sm'}`}>
            {formatINR(totals.totalRemainingPayable)}
          </p>
        </div>
        <div>
          <p className="text-[#60728B]">Total Billed</p>
          <p className={`tabular-nums mt-0.5 font-bold text-[#132238] ${isA5 ? 'text-xs' : 'text-sm'}`}>
            {formatINR(totals.totalBillsAmount)}
          </p>
        </div>
        <div>
          <p className="text-[#60728B]">Total Paid</p>
          <p className={`tabular-nums mt-0.5 font-bold text-[#059669] ${isA5 ? 'text-xs' : 'text-sm'}`}>
            {formatINR(totals.totalPaidAmount)}
          </p>
        </div>
        <div>
          <p className="text-[#60728B]">Pending Dealers</p>
          <p className={`tabular-nums mt-0.5 font-bold text-[#132238] ${isA5 ? 'text-xs' : 'text-sm'}`}>
            {totals.dealersWithPendingCount} / {totals.totalDealersCount}
          </p>
        </div>
      </div>

      <table className={`w-full border-collapse text-left ${isA5 ? 'mt-3 text-[9.5px]' : 'mt-4 text-xs'}`}>
        <thead>
          <tr className="border-b border-[#16263F] text-[#5A6B82]">
            <th className={isA5 ? 'py-1.5 pr-1.5' : 'py-2 pr-2'}>Dealer Name</th>
            <th className={isA5 ? 'py-1.5 px-1.5' : 'py-2 px-2'}>Phone</th>
            <th className={isA5 ? 'py-1.5 px-1.5' : 'py-2 px-2'}>Last Activity</th>
            <th className={`text-right ${isA5 ? 'py-1.5 px-1.5' : 'py-2 px-2'}`}>Total Billed</th>
            <th className={`text-right ${isA5 ? 'py-1.5 px-1.5' : 'py-2 px-2'}`}>Total Paid</th>
            <th className={`text-right ${isA5 ? 'py-1.5 pl-1.5' : 'py-2 pl-2'}`}>Pending Balance</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#E2ECF7]">
          {sorted.map((s) => (
            <tr key={s.dealer.id}>
              <td className={isA5 ? 'py-1.5 pr-1.5' : 'py-2 pr-2'}>
                <div className="font-semibold text-[#132238]">{s.dealer.name}</div>
                {s.dealer.contactPerson && (
                  <div className={`text-[#60728B] ${isA5 ? 'text-[8.5px]' : 'text-[10px]'}`}>
                    {s.dealer.contactPerson}
                  </div>
                )}
              </td>
              <td
                className={`tabular-nums whitespace-nowrap text-[#5A6B82] ${
                  isA5 ? 'py-1.5 px-1.5' : 'py-2 px-2'
                }`}
              >
                {s.dealer.phone || '—'}
              </td>
              <td
                className={`tabular-nums whitespace-nowrap text-[#5A6B82] ${
                  isA5 ? 'py-1.5 px-1.5' : 'py-2 px-2'
                }`}
              >
                {formatDisplayDate(s.lastActivityDate)}
              </td>
              <td
                className={`tabular-nums whitespace-nowrap text-right text-[#132238] ${
                  isA5 ? 'py-1.5 px-1.5' : 'py-2 px-2'
                }`}
              >
                {formatINR(s.totalBilled)}
              </td>
              <td
                className={`tabular-nums whitespace-nowrap text-right text-[#059669] ${
                  isA5 ? 'py-1.5 px-1.5' : 'py-2 px-2'
                }`}
              >
                {formatINR(s.totalPaid)}
              </td>
              <td
                className={`tabular-nums whitespace-nowrap text-right font-semibold ${
                  isA5 ? 'py-1.5 pl-1.5' : 'py-2 pl-2'
                } ${s.remainingBalance > 0.005 ? 'text-[#DC264B]' : 'text-[#059669]'}`}
              >
                {formatINR(s.remainingBalance)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div
        className={`flex items-end justify-between border-t border-[#E2ECF7] text-[#60728B] ${
          isA5 ? 'mt-5 pt-2.5 text-[9px]' : 'mt-8 pt-4 text-[10px]'
        }`}
      >
        <p>Generated from M.S. Toys &amp; Gifts — Dealer Ledger</p>
        <p>Authorized Signatory</p>
      </div>
    </div>
  );
}
