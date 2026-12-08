/** Placeholder data for the dashboard proof of concept (UI only, no API yet). */

export type StatTone = "up" | "warning";

export const DASHBOARD_STATS: { key: string; label: string; value: string; badge?: { label: string; tone: StatTone } }[] = [
  { key: "earnings", label: "Total Earnings", value: "₹1,24,000", badge: { label: "+12%", tone: "up" } },
  { key: "treks", label: "Active Treks", value: "3" },
  { key: "pending", label: "Pending Bookings", value: "5", badge: { label: "Needs Action", tone: "warning" } },
  { key: "trekkers", label: "Total Trekkers", value: "142", badge: { label: "+8 this week", tone: "up" } },
];

export const REVENUE_TREND = {
  thisMonth: 45000,
  change: "+15%",
  // Monthly earnings, oldest first.
  points: [
    { month: "May", value: 14000 },
    { month: "Jun", value: 22000 },
    { month: "Jul", value: 36000 },
    { month: "Aug", value: 31000 },
    { month: "Sep", value: 42000 },
    { month: "Oct", value: 45000 },
  ],
};

export const PENDING_BOOKINGS = [
  { id: "b1", name: "Rahul Verma", trek: "Kedarkantha Trek", amount: 8500, seats: 2, avatarUrl: "https://i.pravatar.cc/100?img=12" },
  { id: "b2", name: "Sarah Jenkins", trek: "Hampta Pass", amount: 12000, seats: 1, avatarUrl: "https://i.pravatar.cc/100?img=47" },
  { id: "b3", name: "Amit Kumar", trek: "Kedarkantha Trek", amount: 4250, seats: 1, avatarUrl: null },
];

export const ACTIVE_TREKS = [
  {
    id: "t1",
    name: "Kedarkantha Winter",
    dates: "Dec 15 - Dec 20",
    booked: 12,
    capacity: 20,
    image: "https://images.scoutripper.com/treks/kedarkantha-trek/snow-capped-mountain-in-kedarkantha.png",
  },
  {
    id: "t2",
    name: "Hampta Pass Trek",
    dates: "Jan 05 - Jan 10",
    booked: 5,
    capacity: 25,
    image: "https://images.scoutripper.com/treks/hampta-pass-trek/beauty-of-hampta-pass-trek.jpg",
  },
];
