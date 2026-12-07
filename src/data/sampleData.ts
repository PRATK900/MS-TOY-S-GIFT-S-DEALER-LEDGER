import type { Dealer, LedgerEntry } from '../types/ledger';

function offsetDateISO(daysFromToday: number): string {
  const dt = new Date();
  dt.setDate(dt.getDate() + daysFromToday);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createSampleLedgerData(): { dealers: Dealer[]; entries: LedgerEntry[] } {
  const dealers: Dealer[] = [
    {
      id: 'dlr_sadar_toys',
      name: 'Sadar Bazar Toys',
      contactPerson: 'Rajesh Aggarwal',
      phone: '9811245670',
      cityNotes: 'Delhi · Ride-ons, bikes & board games',
      openingBalance: 0,
      createdAt: `${offsetDateISO(-25)}T09:00:00.000Z`,
    },
    {
      id: 'dlr_kuber_gifts',
      name: 'Kuber Novelties',
      contactPerson: 'Sandeep Jain',
      phone: '9829034128',
      cityNotes: 'Jaipur · Showpieces, lamps & gift hampers',
      openingBalance: 0,
      createdAt: `${offsetDateISO(-22)}T10:15:00.000Z`,
    },
    {
      id: 'dlr_mahavir_rc',
      name: 'Mahavir RC World',
      contactPerson: 'Nitin Khandelwal',
      phone: '9820561904',
      cityNotes: 'Mumbai · RC cars, drones & batteries',
      openingBalance: 12000,
      createdAt: `${offsetDateISO(-20)}T08:45:00.000Z`,
    },
    {
      id: 'dlr_balaji_plush',
      name: 'Balaji Soft Toys',
      contactPerson: 'Vikram Sharma',
      phone: '9910478231',
      cityNotes: 'Noida · Plush bears & baby rattles',
      openingBalance: 0,
      createdAt: `${offsetDateISO(-18)}T11:30:00.000Z`,
    },
    {
      id: 'dlr_ganesh_pack',
      name: 'Ganesh Gift Pack',
      contactPerson: 'Mahesh Gupta',
      phone: '9810823419',
      cityNotes: 'Delhi · Gift boxes & festive wraps',
      openingBalance: 0,
      createdAt: `${offsetDateISO(-15)}T12:00:00.000Z`,
    },
  ];

  const entries: LedgerEntry[] = [
    // Today
    {
      id: 'ent_sadar_today',
      dealerId: 'dlr_sadar_toys',
      type: 'bill',
      invoiceNumber: 'SB-1142',
      date: offsetDateISO(0),
      amount: 42500,
      notes: '12 cartons kids cycles & learning kits',
      createdAt: `${offsetDateISO(0)}T10:30:00.000Z`,
    },
    {
      id: 'ent_kuber_today',
      dealerId: 'dlr_kuber_gifts',
      type: 'payment',
      date: offsetDateISO(0),
      amount: 18000,
      paymentMode: 'UPI',
      reference: 'UPI/4338192014',
      notes: 'Part payment via GPay',
      createdAt: `${offsetDateISO(0)}T09:15:00.000Z`,
    },

    // Yesterday
    {
      id: 'ent_mahavir_yest',
      dealerId: 'dlr_mahavir_rc',
      type: 'bill',
      invoiceNumber: 'MRC-908',
      date: offsetDateISO(-1),
      amount: 51200,
      notes: 'Stunt RC cars & rechargeable monster trucks',
      createdAt: `${offsetDateISO(-1)}T16:40:00.000Z`,
    },
    {
      id: 'ent_balaji_yest',
      dealerId: 'dlr_balaji_plush',
      type: 'payment',
      date: offsetDateISO(-1),
      amount: 24500,
      paymentMode: 'Cash',
      reference: 'Receipt #82',
      notes: 'Full bill settled in cash',
      createdAt: `${offsetDateISO(-1)}T13:10:00.000Z`,
    },

    // Earlier dates
    {
      id: 'ent_kuber_prev',
      dealerId: 'dlr_kuber_gifts',
      type: 'bill',
      invoiceNumber: 'KNG-531',
      date: offsetDateISO(-3),
      amount: 47800,
      notes: 'Crystal lamps, snow globes & wedding sets',
      createdAt: `${offsetDateISO(-3)}T15:10:00.000Z`,
    },
    {
      id: 'ent_sadar_prev_pay',
      dealerId: 'dlr_sadar_toys',
      type: 'payment',
      date: offsetDateISO(-4),
      amount: 30000,
      paymentMode: 'Bank Transfer/NEFT',
      reference: 'NEFT88291032',
      notes: 'Against invoice SB-1089',
      createdAt: `${offsetDateISO(-4)}T17:20:00.000Z`,
    },
    {
      id: 'ent_sadar_prev_bill',
      dealerId: 'dlr_sadar_toys',
      type: 'bill',
      invoiceNumber: 'SB-1089',
      date: offsetDateISO(-7),
      amount: 64800,
      notes: 'Battery bikes, dollhouses & board games',
      createdAt: `${offsetDateISO(-7)}T11:00:00.000Z`,
    },
    {
      id: 'ent_balaji_prev',
      dealerId: 'dlr_balaji_plush',
      type: 'bill',
      invoiceNumber: 'BP-214',
      date: offsetDateISO(-8),
      amount: 24500,
      notes: '3ft & 5ft plush teddy bears',
      createdAt: `${offsetDateISO(-8)}T12:15:00.000Z`,
    },
    {
      id: 'ent_mahavir_pay',
      dealerId: 'dlr_mahavir_rc',
      type: 'payment',
      date: offsetDateISO(-9),
      amount: 25000,
      paymentMode: 'Cheque',
      reference: 'CHQ #004812',
      notes: 'Part payment cleared',
      createdAt: `${offsetDateISO(-9)}T14:40:00.000Z`,
    },
    {
      id: 'ent_ganesh_pay',
      dealerId: 'dlr_ganesh_pack',
      type: 'payment',
      date: offsetDateISO(-10),
      amount: 14500,
      paymentMode: 'UPI',
      reference: 'UPI/4320182911',
      notes: 'Settled invoice SGP-109',
      createdAt: `${offsetDateISO(-10)}T16:00:00.000Z`,
    },
    {
      id: 'ent_ganesh_bill',
      dealerId: 'dlr_ganesh_pack',
      type: 'bill',
      invoiceNumber: 'SGP-109',
      date: offsetDateISO(-12),
      amount: 14500,
      notes: 'Rigid gift boxes, ribbons & wrapping rolls',
      createdAt: `${offsetDateISO(-12)}T11:30:00.000Z`,
    },
  ];

  return { dealers, entries };
}
