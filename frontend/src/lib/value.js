export const SWAP_TOLERANCE=0.05;
export const isEqualValue=(a,b)=>Math.abs(a-b)<=Math.max(a,b)*SWAP_TOLERANCE;
export const formatMoney=(amount,currency)=>`${Number(amount).toLocaleString()} ${currency}`;
