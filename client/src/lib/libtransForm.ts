export interface TransformedData {
  label?: string | number;
  month?: number | string;
  year?: number | string;
  [key: string]: string | number | object | undefined;
}

export const transformData = (rawData: any[]): TransformedData[] => {
  if (!rawData || rawData.length === 0) return [];

  const item = rawData[0];

  console.log("First Item in Raw Data:", item);


  if (item.series && Array.isArray(item.series) && item.series.length > 0) {
    const series = item.series[0];
    if (series.categories && series.values && Array.isArray(series.categories) && Array.isArray(series.values)) {
      console.log("Processing series data with categories and values");
      return series.categories.map((category: string, index: number) => ({
        label: category,
        value: series.values[index] || 0
      }));
    }
  }

  const arrayKey = Object.keys(item).find((k) => Array.isArray(item[k]));

  console.log("Array Key Found:", arrayKey);

  if (arrayKey && Array.isArray(item[arrayKey])) {
    console.log("Nested Array Data:", item[arrayKey]);
    const nestedArray = item[arrayKey] as any[];
    if (
      nestedArray.every(
        (d) =>
          typeof d === "object" &&
          "data" in d &&
          Array.isArray(d.data)
      )
    ) {
      const flat = nestedArray.flatMap((block) =>
        block.data.map((entry: any) => ({
          month: entry.month ?? entry.label,
          year: block.year ?? block.label,
          ...entry,
        }))
      );

      const grouped: Record<string, any> = {};

      flat.forEach((row) => {
        const m = row.month;
        const y = row.year;
        const value =
          row.totalSales ??
          row.value ??
          row.sales ??
          row.amount ??
          0;

        if (!grouped[m]) grouped[m] = { month: m };
        grouped[m][y] = value;
      });

      return Object.values(grouped);
    }

    return nestedArray.map((entry, idx) => ({
      label: entry.label ?? idx + 1,
      ...entry,
    }));
  }

  const nestedKey = Object.keys(item).find(
    (k) => typeof item[k] === "object" && !Array.isArray(item[k])
  );

  console.log("Nested Object Key Found:", nestedKey);
  if (nestedKey) {
    return Object.entries(item[nestedKey] as Record<string, any>).map(
      ([label, values]) => ({
        label,
        ...(typeof values === "object" ? values : { value: values }),
      })
    );
  }
  const dimensionKey = Object.keys(item).find(
    (k) => typeof item[k] === "string"
  );
  if (dimensionKey) {
    return rawData.map((d) => ({
      label: d[dimensionKey],
      ...Object.fromEntries(
        Object.entries(d).filter(([k]) => k !== dimensionKey)
      ),
    }));
  }
  return rawData.map((d, idx) => ({
    label: d.label || `Item ${idx + 1}`,
    ...d,
  }));
};

export const formatKey = (key: string): string => {
  if (!key) return "";
  return key
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
};