import { Card } from "@/components/ui/card";
import { LucideIcon } from "lucide-react";

interface StatBreakdown {
  label: string;
  value: number;
  color?: string;
}

interface StatCardProps {
  title: string;
  value: string | number;
  icon: LucideIcon;
  description?: string;
  trend?: {
    value: string;
    isPositive: boolean;
  };
  colorScheme?: 'primary' | 'secondary' | 'accent' | 'success';
  breakdown?: StatBreakdown[];
}

export function StatCard({ 
  title, 
  value, 
  icon: Icon, 
  description, 
  trend,
  colorScheme = 'primary',
  breakdown
}: StatCardProps) {
  const colorClasses = {
    primary: 'from-primary/20 to-primary/5 text-primary',
    secondary: 'from-secondary/20 to-secondary/5 text-secondary',
    accent: 'from-accent/20 to-accent/5 text-accent',
    success: 'from-green-500/20 to-green-500/5 text-green-600',
  };

  const iconBgClasses = {
    primary: 'bg-gradient-to-br from-primary to-primary/80 shadow-primary/30',
    secondary: 'bg-gradient-to-br from-secondary to-secondary/80 shadow-secondary/30',
    accent: 'bg-gradient-to-br from-accent to-accent/80 shadow-accent/30',
    success: 'bg-gradient-to-br from-green-500 to-green-600 shadow-green-500/30',
  };

  return (
    <Card className="relative overflow-hidden group hover:shadow-lg transition-all duration-300 hover:-translate-y-1">
      <div className={`absolute inset-0 bg-gradient-to-br ${colorClasses[colorScheme]} opacity-0 group-hover:opacity-100 transition-opacity duration-300`} />
      <div className="relative p-6">
        <div className="flex items-start justify-between mb-4">
          <div>
            <p className="text-sm font-medium text-muted-foreground mb-1">{title}</p>
            <p className="text-3xl font-bold text-card-foreground">{value}</p>
          </div>
          <div className={`w-12 h-12 rounded-xl ${iconBgClasses[colorScheme]} flex items-center justify-center shadow-lg`}>
            <Icon className="w-6 h-6 text-white" />
          </div>
        </div>
        {description && (
          <p className="text-xs text-muted-foreground">{description}</p>
        )}
        {breakdown && breakdown.length > 0 && (
          <div className="mt-4 pt-4 border-t border-border/50 space-y-2">
            {breakdown.map((item, index) => (
              <div key={index} className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground flex items-center gap-1">
                  {item.color && (
                    <span className={`w-2 h-2 rounded-full ${item.color}`} />
                  )}
                  {item.label}
                </span>
                <span className="font-semibold text-card-foreground">{item.value}</span>
              </div>
            ))}
          </div>
        )}
        {trend && (
          <p className={`text-xs mt-2 font-medium ${trend.isPositive ? 'text-green-600' : 'text-red-600'}`}>
            {trend.value}
          </p>
        )}
      </div>
    </Card>
  );
}
