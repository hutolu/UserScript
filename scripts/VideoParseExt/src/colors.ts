export function categoryColor(category: string): string {
  return category === 'short' ? 'secondary' : category === 'social' ? 'warning' : 'primary'
}
