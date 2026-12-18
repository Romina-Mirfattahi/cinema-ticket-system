export const seatTypeLabels = { standard: "معمولی", vip: "VIP", accessible: "دسترس‌پذیر" };
export const priceText = value => `${Number(value).toLocaleString("fa-IR", { maximumFractionDigits: 2 })} تومان`;

export function selectionTotal(seats) {
  return seats.reduce((sum, seat) => sum + Math.round(Number(seat.unit_price) * 100), 0) / 100;
}
