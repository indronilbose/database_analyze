export const formatKey = (key: string): string => {
  if (!key) return "";
  return key
    .replace(/([a-z])([A-Z])/g, "$1 $2") 
    .replace(/_/g, " ")                  
    .replace(/\b\w/g, (c) => c.toUpperCase());
};