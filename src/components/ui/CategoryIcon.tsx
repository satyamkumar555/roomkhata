import {
  Utensils,
  ShoppingCart,
  Carrot,
  Zap,
  Home,
  Droplets,
  Wifi,
  Flame,
  Sparkles,
  Car,
  Tag,
} from 'lucide-react';

interface CategoryIconProps {
  icon: string;
  className?: string;
  color?: string;
}

export function CategoryIcon({ icon, className = 'w-4 h-4', color }: CategoryIconProps) {
  const props = { className, style: color ? { color } : undefined };
  switch (icon) {
    case 'Utensils':
      return <Utensils {...props} />;
    case 'ShoppingCart':
      return <ShoppingCart {...props} />;
    case 'Carrot':
      return <Carrot {...props} />;
    case 'Zap':
      return <Zap {...props} />;
    case 'Home':
      return <Home {...props} />;
    case 'Droplets':
      return <Droplets {...props} />;
    case 'Wifi':
      return <Wifi {...props} />;
    case 'Flame':
      return <Flame {...props} />;
    case 'Sparkles':
      return <Sparkles {...props} />;
    case 'Car':
      return <Car {...props} />;
    default:
      return <Tag {...props} />;
  }
}
