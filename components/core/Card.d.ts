export interface CardProps {
  children: React.ReactNode;
  padding?: string;
  hover?: boolean;
  style?: React.CSSProperties;
}

export interface StatCardProps {
  label: string;
  value: string;
  delta?: string;
  positive?: boolean;
}
