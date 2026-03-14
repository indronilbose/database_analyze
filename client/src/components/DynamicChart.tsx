import { formatKey } from "@/lib/formatKey";
import { transformData } from "@/lib/libtransForm";
import React from "react";
import { BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer, ScatterChart, Scatter, ZAxis } from "recharts";
import DataTable from "./DataTable";

const defaultFormatKey = (key: string) => {
  if (!key) return '';
  let formatted = key
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z])([A-Z][a-z])/g, '$1 $2')
    .replace(/(\d)([A-Za-z])/g, '$1 $2')
    .replace(/([A-Za-z])(\d)/g, '$1 $2');
  formatted = formatted
    .split(' ')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');

  return formatted.trim();
};

const safeFormatKey = formatKey || defaultFormatKey;

type ChartType = "bar" | "stacked_bar" | "grouped_bar" | "line" | "pie" | "trendline" | "table" | "card" | "treemap" | "map" | "heatmap" | "bubble" | "vertical_bar";

interface DataSeries {
  name: string;
  values: (string | number)[];
}

interface ChartData {
  labels?: (string | number)[];
  data_series?: DataSeries[];
  columns?: string[];
  rows?: Record<string, any>[];
  nodes?: { name: string; value: number; parent?: string }[];
  regions?: { name: string; code: string; value: number }[];
  x_labels?: string[];
  y_labels?: string[];
  matrix?: number[][];
  points?: { x: number; y: number; size: number; label?: string }[];
}

interface ChartConfig {
  chart_type: ChartType;
  data: ChartData[] | ChartData;
  description?: string;
  title?: string;
}

interface DynamicChartProps {
  rawData?: any[];
  chart_type?: ChartType;
  chartConfig?: ChartConfig;
  height?: number | string;
}

interface TransformedData {
  label?: string | number;
  [key: string]: string | number | object | undefined;
}

// Fixed color palette - consistent colors

// Deterministic color function based on index or string hash
const getCssVariableColor = (index: number): string => {
  const chartColors = [
    'var(--chart-1)',
    'var(--chart-2)',
    'var(--chart-3)',
    'var(--chart-4)',
    'var(--chart-5)',
    // Fallbacks if you need more than 5 colors
    '#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0', '#9966FF', '#FF9F40',
    '#00C49F', '#8884d8', '#ffc658', '#ff8042', '#8dd1e1', '#87ceeb',
    '#82ca9d', '#d084d0', '#ff6b6b', '#4ecdc4', '#45b7d1', '#96ceb4',
    '#feca57', '#ff9ff3', '#54a0ff', '#5f27cd', '#00d2d3', '#ff9f43'
  ];

  return chartColors[index] || chartColors[index % chartColors.length];
};

// Deterministic color function based on index or string hash
const getConsistentColor = (identifier: string | number, index: number = 0): string => {
  return getCssVariableColor(index);
};
const getColorForIndex = (index: number): string => {
  return getCssVariableColor(index);
};


const transformDataFromAPI = (chartData: ChartData | any[], chartType?: ChartType): TransformedData[] => {
  if (!chartData) {
    console.log("transformDataFromAPI: No chart data provided");
    return [];
  }


  if (chartType === "card" && Array.isArray(chartData)) {
    return chartData.map((item: any, index: number) => ({
      label: item.label || `Card ${index + 1}`,
      value: Number(item.value) || 0,
    }));
  }

  if (chartType === "treemap" && 'nodes' in chartData) {
    return chartData.nodes.map((node: any) => ({
      label: node.name || "Unknown",
      value: Number(node.value) || 0,
    }));
  }

  if (chartType === "map" && 'regions' in chartData) {
    return chartData.regions.map((region: any) => ({
      label: region.name || "Unknown",
      value: Number(region.value) || 0,
    }));
  }

  if (chartType === "heatmap" && 'matrix' in chartData && 'x_labels' in chartData && 'y_labels' in chartData) {
    const { x_labels, y_labels, matrix } = chartData;
    const transformed: TransformedData[] = [];

    for (let i = 0; i < y_labels.length; i++) {
      for (let j = 0; j < x_labels.length; j++) {
        transformed.push({
          x_label: x_labels[j],
          y_label: y_labels[i],
          value: Number(matrix[i][j]) || 0,
        });
      }
    }
    return transformed;
  }

  if (chartType === "bubble" && 'points' in chartData) {
    return chartData.points.map((point: any) => ({
      x: Number(point.x) || 0,
      y: Number(point.y) || 0,
      size: Number(point.size) || 0,
      label: point.label || `Point ${point.x}-${point.y}`,
    }));
  }

  if ('columns' in chartData && 'rows' in chartData) {
    return (chartData as ChartData).rows?.map((row, idx) => ({
      label: row[(chartData as ChartData).columns![0]] || `Row ${idx + 1}`,
      ...row,
    })) || [];
  }

  if ('labels' in chartData && 'data_series' in chartData) {
    const { labels, data_series } = chartData as ChartData;
    if (!labels || !data_series) {
      console.log(`ERROR: Missing ${!labels ? 'labels' : 'data_series'} for ${chartType}`);
      return [];
    }
    return labels.map((label, idx) => {
      const dataPoint: TransformedData = { label };
      data_series.forEach((series) => {
        dataPoint[series.name] = Number(series.values[idx]) || 0;
      });
      return dataPoint;
    });
  }

  // console.log("No matching data format found for:", chartType, chartData);
  return [];
};

const computeTrendline = (data: TransformedData[], valueKey: string, labelKey: string = "label") => {
  const n = data.length;
  if (n === 0) return [];

  const xs = data.map((_, i) => i + 1);
  const ys = data.map((d) => Number(d[valueKey]) || 0);

  const sumX = xs.reduce((a, b) => a + b, 0);
  const sumY = ys.reduce((a, b) => a + b, 0);
  const sumXY = xs.reduce((acc, x, i) => acc + x * ys[i], 0);
  const sumX2 = xs.reduce((acc, x) => acc + x * x, 0);

  const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
  const intercept = (sumY - slope * sumX) / n;

  return xs.map((x, i) => ({
    [labelKey]: data[i][labelKey],
    [valueKey]: ys[i],
    trend: slope * x + intercept,
  }));
};

const CardView: React.FC<{ data: TransformedData[] }> = ({ data }) => {
  if (!data || data.length === 0) return <p>No data available</p>;

  const formatLabel = (label: string): string => {
    if (!label) return '';

    const compoundWords = [
      { from: /^totalstudents$/i, to: 'Total Students' },
      { from: /^averageallottedamount$/i, to: 'Average Allotted Amount' },
      { from: /^activestudents$/i, to: 'Active Students' },
      { from: /^totalteachers$/i, to: 'Total Teachers' },
      { from: /^totalusers$/i, to: 'Total Users' },
      { from: /^activeusers$/i, to: 'Active Users' },
    ];

    for (let compound of compoundWords) {
      if (compound.from.test(label)) {
        return compound.to;
      }
    }

    return label
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .replace(/([a-zA-Z])(\d)/g, '$1 $2')
      .replace(/(\d)([a-zA-Z])/g, '$1 $2')
      .replace(/\b\w/g, (l) => l.toUpperCase())
      .trim();
  };

  // Get optimal column count based on number of cards
  const getGridCols = (count: number) => {
    if (count === 1) return "grid-cols-1";
    if (count === 2) return "grid-cols-1 md:grid-cols-2";
    if (count === 3) return "grid-cols-1 md:grid-cols-2 lg:grid-cols-3";
    if (count === 4) return "grid-cols-1 md:grid-cols-2 lg:grid-cols-4";
    if (count <= 6) return "grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3";
    return "grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4";
  };

  return (
    <div className={`grid ${getGridCols(data.length)} gap-4 mt-4 w-full`}>
      {data.map((item, idx) => {
        const value = typeof item.value === "number" ? item.value : 0;
        const formattedValue = typeof item.value === "number"
          ? item.value.toLocaleString()
          : String(item.value ?? "N/A");

        // Dynamic color based on index for visual variety
        const cardColors = [
          'from-blue-500 to-blue-600',
          'from-emerald-500 to-emerald-600',
          'from-purple-500 to-purple-600',
          'from-orange-500 to-orange-600',
          'from-cyan-500 to-cyan-600',
          'from-pink-500 to-pink-600',
        ];
        const gradientClass = cardColors[idx % cardColors.length];

        return (
          <div
            key={idx}
            className="group relative bg-white dark:bg-gray-800/90 backdrop-blur-sm rounded-xl shadow-lg border border-gray-200/50 dark:border-gray-700/50 p-6 transition-all duration-300 hover:shadow-xl hover:scale-[1.02] hover:-translate-y-1"
          >
            {/* Gradient accent bar */}
            <div className={`absolute top-0 left-0 right-0 h-1 bg-gradient-to-r ${gradientClass} rounded-t-xl`}></div>

            {/* Content container */}
            <div className="flex flex-col h-full justify-between min-h-[100px]">
              {/* Label */}
              <div className="mb-4">
                <h3 className="text-sm font-semibold text-gray-600 dark:text-gray-300 leading-tight line-clamp-2">
                  {formatLabel(item.label as string)}
                </h3>
              </div>

              {/* Value */}
              <div className="flex items-end justify-between">
                <div className="flex-1">
                  <div className={`text-2xl md:text-3xl font-bold bg-gradient-to-r ${gradientClass} bg-clip-text text-transparent leading-none`}>
                    {formattedValue}
                  </div>

                  {/* Optional trend indicator or secondary info */}
                  {typeof value === 'number' && value > 0 && (
                    <div className="mt-2 flex items-center text-xs text-gray-500 dark:text-gray-400">

                    </div>
                  )}
                </div>

                {/* Optional icon or visual element */}
                <div className={`w-8 h-8 rounded-lg bg-gradient-to-br ${gradientClass} opacity-10 group-hover:opacity-20 transition-opacity duration-300`}></div>
              </div>
            </div>

            {/* Hover effect overlay */}
            <div className="absolute inset-0 bg-gradient-to-br from-transparent via-transparent to-gray-50/5 dark:to-gray-900/5 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
          </div>
        );
      })}
    </div>
  );
};

const TreemapView = ({ data, height = 300 }: { data: TransformedData[], height?: number | string }) => {
  if (!data || data.length === 0) return <p>No data available</p>;

  const keys = data.length > 0
    ? Object.keys(data[0]).filter(
      (k) => k !== "label" && typeof data[0][k] === "number"
    )
    : [];

  const valueKey = keys[0] || "value";

  // Use consistent colors based on index
  const treemapData = data.map((item, index) => ({
    name: String(item.label || `Item ${index + 1}`),
    size: Number(item[valueKey]) || 0,
    fill: getColorForIndex(index), // Fixed: Use consistent color
  })).filter(item => item.size > 0); // Filter out zero values

  if (treemapData.length === 0) {
    return <p>No valid data for treemap visualization</p>;
  }

  // Sort data by size for better layout
  treemapData.sort((a, b) => b.size - a.size);

  // Improved squarified treemap algorithm
  const squarify = (data, x, y, width, height) => {
    if (data.length === 0) return [];

    const total = data.reduce((sum, d) => sum + d.size, 0);
    const rectangles = [];

    // Normalize sizes to areas
    const areas = data.map(d => (d.size / total) * (width * height));

    let remaining = [...data];
    let currentX = x;
    let currentY = y;
    let remainingWidth = width;
    let remainingHeight = height;

    while (remaining.length > 0) {
      // Calculate how many items to place in current row/column
      const aspectRatio = remainingWidth / remainingHeight;
      const isWide = aspectRatio > 1;

      // For wide rectangles, place items vertically; for tall rectangles, place horizontally
      let rowItems = [];
      let rowSize = 0;
      let bestRatio = Infinity;

      // Find optimal number of items for current row/column
      for (let i = 1; i <= remaining.length; i++) {
        const items = remaining.slice(0, i);
        const totalArea = items.reduce((sum, item, idx) => sum + areas[data.indexOf(item)], 0);

        if (isWide) {
          // Placing vertically in a wide space
          const itemWidth = totalArea / remainingHeight;
          const maxHeight = Math.max(...items.map(item => {
            const area = areas[data.indexOf(item)];
            return area / itemWidth;
          }));
          const ratio = Math.max(itemWidth / maxHeight, maxHeight / itemWidth);

          if (ratio < bestRatio) {
            bestRatio = ratio;
            rowItems = items;
            rowSize = itemWidth;
          } else {
            break; // Ratio getting worse, stop
          }
        } else {
          // Placing horizontally in a tall space
          const itemHeight = totalArea / remainingWidth;
          const maxWidth = Math.max(...items.map(item => {
            const area = areas[data.indexOf(item)];
            return area / itemHeight;
          }));
          const ratio = Math.max(itemHeight / maxWidth, maxWidth / itemHeight);

          if (ratio < bestRatio) {
            bestRatio = ratio;
            rowItems = items;
            rowSize = itemHeight;
          } else {
            break; // Ratio getting worse, stop
          }
        }
      }

      // Place the selected items
      let tempX = currentX;
      let tempY = currentY;

      rowItems.forEach(item => {
        const area = areas[data.indexOf(item)];
        let rectWidth, rectHeight;

        if (isWide) {
          rectWidth = rowSize;
          rectHeight = area / rectWidth;
        } else {
          rectHeight = rowSize;
          rectWidth = area / rectHeight;
        }

        rectangles.push({
          ...item,
          x: tempX,
          y: tempY,
          width: rectWidth,
          height: rectHeight
        });

        if (isWide) {
          tempY += rectHeight;
        } else {
          tempX += rectWidth;
        }
      });

      // Update remaining space
      remaining = remaining.slice(rowItems.length);
      if (isWide) {
        currentX += rowSize;
        remainingWidth -= rowSize;
      } else {
        currentY += rowSize;
        remainingHeight -= rowSize;
      }

      // Update areas array to reflect remaining items
      const remainingIndices = remaining.map(item => data.indexOf(item));
      const remainingTotal = remainingIndices.reduce((sum, idx) => sum + areas[idx], 0);
      const scaleFactor = (remainingWidth * remainingHeight) / remainingTotal;
      remainingIndices.forEach(idx => {
        areas[idx] *= scaleFactor;
      });
    }

    return rectangles;
  };

  const svgWidth = 800;
  const svgHeight = typeof height === 'number' ? height : 400;
  const padding = 10;

  const layout = squarify(
    treemapData,
    padding,
    padding,
    svgWidth - 2 * padding,
    svgHeight - 2 * padding
  );

  return (
    <div className="w-full">
      {/* <div className="mb-4 text-sm text-gray-600 dark:text-gray-400 text-center">
        Hierarchical Data Distribution
      </div> */}
      <div className="w-full flex justify-center">
        <svg
          width={svgWidth}
          height={svgHeight}
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
        >
          {/* Background */}
          <rect
            width={svgWidth}
            height={svgHeight}
            fill="transparent"
          />

          {/* Treemap rectangles */}
          {layout.map((rect, index) => {
            const minDimension = Math.min(rect.width, rect.height);
            const showValue = minDimension > 40;
            const showLabel = minDimension > 60;
            const fontSize = Math.min(minDimension / 4, 16, rect.width / 8);
            const labelFontSize = Math.min(minDimension / 6, 12, rect.width / 10);

            return (
              <g key={index}>
                {/* Rectangle */}
                <rect
                  x={rect.x}
                  y={rect.y}
                  width={rect.width}
                  height={rect.height}
                  fill={rect.fill}
                  stroke="#ffffff"
                  strokeWidth={2}
                  className="cursor-pointer hover:opacity-80 transition-opacity duration-200"
                  rx={4}
                  ry={4}
                />

                {/* Value text */}
                {showValue && (
                  <text
                    x={rect.x + rect.width / 2}
                    y={rect.y + rect.height / 2 - (showLabel ? fontSize / 2 : 0)}
                    textAnchor="middle"
                    fill="white"
                    fontSize={fontSize}
                    fontWeight="bold"
                    dominantBaseline="middle"
                    className="pointer-events-none"
                  >
                    {rect.size.toLocaleString()}
                  </text>
                )}

                {/* Label text */}
                {showLabel && (
                  <text
                    x={rect.x + rect.width / 2}
                    y={rect.y + rect.height / 2 + fontSize}
                    textAnchor="middle"
                    fill="white"
                    fontSize={labelFontSize}
                    dominantBaseline="middle"
                    className="pointer-events-none"
                  >
                    {rect.name.length > (rect.width / 8) ?
                      rect.name.substring(0, Math.floor(rect.width / 8)) + "..." :
                      rect.name
                    }
                  </text>
                )}

                {/* Tooltip */}
                <title>{`${rect.name}: ${rect.size.toLocaleString()}`}</title>
              </g>
            );
          })}

          {/* Border */}
          <rect
            x={padding}
            y={padding}
            width={svgWidth - 2 * padding}
            height={svgHeight - 2 * padding}
            fill="none"
            stroke="#e5e7eb"
            strokeWidth={1}
            rx={4}
            ry={4}
          />
        </svg>
      </div>

      {/* Legend */}
      <div className="mt-4 flex flex-wrap justify-center gap-3">
        {layout.slice(0, 6).map((item, index) => (
          <div key={index} className="flex items-center gap-2">
            <div
              className="w-4 h-4 rounded"
              style={{ backgroundColor: item.fill }}
            ></div>
            <span className="text-xs text-gray-600 dark:text-gray-400">
              {item.name}: {item.size.toLocaleString()}
            </span>
          </div>
        ))}
        {layout.length > 6 && (
          <span className="text-xs text-gray-500">
            +{layout.length - 6} more
          </span>
        )}
      </div>
    </div>
  );
};

const MapView: React.FC<{ data: TransformedData[] }> = ({ data }) => {
  if (!data || data.length === 0) return <p>No data available</p>;

  const keys = data.length > 0
    ? Object.keys(data[0]).filter(
      (k) => k !== "label" && typeof data[0][k] === "number"
    )
    : [];

  if (keys.length === 0) {
    return <p>No numeric data available for map visualization</p>;
  }

  const valueKey = keys[0];
  const maxValue = Math.max(...data.map(item => Number(item[valueKey]) || 0));
  const minValue = Math.min(...data.map(item => Number(item[valueKey]) || 0));

  // Dynamic color scale function
  const getColor = (value: number) => {
    if (maxValue === minValue) return "#60a5fa";
    const ratio = (value - minValue) / (maxValue - minValue);

    // Generate color based on ratio (blue gradient)
    const r = Math.round(96 + (255 - 96) * (1 - ratio)); // Light to dark
    const g = Math.round(165 + (255 - 165) * (1 - ratio));
    const b = Math.round(250 - 100 * ratio); // Keep blue tone

    return `rgb(${r}, ${g}, ${b})`;
  };

  // Generate dynamic polygon shapes for each region
  const generatePolygon = (index: number, total: number, value: number) => {
    const cols = Math.ceil(Math.sqrt(total));
    const rows = Math.ceil(total / cols);
    const baseSize = 60;
    const padding = 8;

    const row = Math.floor(index / cols);
    const col = index % cols;

    // Base position
    const centerX = 50 + col * (baseSize + padding);
    const centerY = 50 + row * (baseSize + padding);

    // Create organic, map-like shapes using value to influence shape
    const valueRatio = maxValue > minValue ? (value - minValue) / (maxValue - minValue) : 0.5;
    const shapeSize = baseSize * (0.6 + 0.4 * valueRatio); // Larger areas for higher values

    // Generate deterministic polygon points based on index (Fixed: removed random)
    const seed = index * 123 + 456; // Simple seeding
    const deterministicValue = (n: number) => ((seed + n * 789) % 1000) / 1000;

    const sides = 6 + Math.floor(deterministicValue(0) * 4); // 6-9 sides for organic look
    const points: [number, number][] = [];

    for (let i = 0; i < sides; i++) {
      const angle = (i / sides) * 2 * Math.PI;
      const radiusVariation = 0.7 + 0.6 * deterministicValue(i + 1); // Irregular radius
      const radius = (shapeSize / 2) * radiusVariation;

      const x = centerX + Math.cos(angle) * radius;
      const y = centerY + Math.sin(angle) * radius;
      points.push([x, y]);
    }

    return {
      points,
      centerX,
      centerY,
      path: `M${points.map(p => p.join(',')).join('L')}Z`
    };
  };

  // Calculate SVG dimensions based on data
  const cols = Math.ceil(Math.sqrt(data.length));
  const rows = Math.ceil(data.length / cols);
  const baseSize = 60;
  const padding = 8;
  const margin = 50;

  const svgWidth = cols * (baseSize + padding) + margin * 2;
  const svgHeight = rows * (baseSize + padding) + margin * 2 + 60; // Extra for legend

  // Sort data by value for better visual hierarchy
  const sortedData = [...data].sort((a, b) =>
    (Number(b[valueKey]) || 0) - (Number(a[valueKey]) || 0)
  );

  return (
    <div className="w-full">
      <div className="mb-4 text-sm text-gray-600 dark:text-gray-400 text-center">
        Geographic Distribution Map
      </div>

      <div className="w-full flex justify-center">
        <svg
          width={svgWidth}
          height={svgHeight}
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="border border-gray-300 dark:border-gray-600 rounded-lg shadow-sm bg-gradient-to-b from-blue-50 to-blue-100 dark:from-gray-800 dark:to-gray-900"
        >
          {/* Background pattern to simulate map texture */}
          <defs>
            <pattern id="mapPattern" patternUnits="userSpaceOnUse" width="20" height="20">
              <rect width="20" height="20" fill="rgba(255,255,255,0.05)" />
              <circle cx="10" cy="10" r="1" fill="rgba(255,255,255,0.1)" />
            </pattern>
          </defs>
          <rect width={svgWidth} height={svgHeight} fill="url(#mapPattern)" />

          {/* Generate regions */}
          {sortedData.map((region, index) => {
            const value = Number(region[valueKey]) || 0;
            const shape = generatePolygon(index, sortedData.length, value);
            const color = getColor(value);
            const regionName = String(region.label || `Region ${index + 1}`);

            return (
              <g key={index}>
                {/* Region polygon */}
                <path
                  d={shape.path}
                  fill={color}
                  stroke="#ffffff"
                  strokeWidth={2}
                  className="cursor-pointer hover:opacity-80 transition-all duration-200 hover:stroke-gray-400"
                  style={{
                    filter: value > (maxValue * 0.7) ? 'drop-shadow(2px 2px 4px rgba(0,0,0,0.2))' : 'none'
                  }}
                />

                {/* Region label */}
                <text
                  x={shape.centerX}
                  y={shape.centerY - 8}
                  textAnchor="middle"
                  fill="#1f2937"
                  fontSize={9}
                  fontWeight="600"
                  className="pointer-events-none"
                >
                  {regionName.length > 10 ? regionName.substring(0, 8) + '..' : regionName}
                </text>

                {/* Value display */}
                <text
                  x={shape.centerX}
                  y={shape.centerY + 6}
                  textAnchor="middle"
                  fill="#1f2937"
                  fontSize={11}
                  fontWeight="bold"
                  className="pointer-events-none"
                >
                  {value.toLocaleString()}
                </text>

                {/* Tooltip */}
                <title>{`${regionName}: ${value.toLocaleString()}`}</title>
              </g>
            );
          })}

          {/* Dynamic Legend */}
          <g transform={`translate(${margin}, ${svgHeight - 50})`}>
            <text
              x={0}
              y={0}
              fill="#374151"
              fontSize={12}
              fontWeight="bold"
            >
              Value Scale:
            </text>

            {/* Color gradient bar */}
            <defs>
              <linearGradient id="dynamicGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor={getColor(minValue)} />
                <stop offset="25%" stopColor={getColor(minValue + (maxValue - minValue) * 0.25)} />
                <stop offset="50%" stopColor={getColor(minValue + (maxValue - minValue) * 0.5)} />
                <stop offset="75%" stopColor={getColor(minValue + (maxValue - minValue) * 0.75)} />
                <stop offset="100%" stopColor={getColor(maxValue)} />
              </linearGradient>
            </defs>

            <rect
              x={0}
              y={10}
              width={200}
              height={15}
              fill="url(#dynamicGradient)"
              stroke="#d1d5db"
              strokeWidth={1}
              rx={3}
            />

            <text x={0} y={40} fill="#6b7280" fontSize={10}>
              {minValue.toLocaleString()}
            </text>
            <text x={200} y={40} fill="#6b7280" fontSize={10} textAnchor="end">
              {maxValue.toLocaleString()}
            </text>
          </g>
        </svg>
      </div>

      {/* Summary Statistics */}
      <div className="mt-4 text-center">
        <div className="text-xs text-gray-500 space-x-4">
          <span>Total Regions: {data.length}</span>
          <span>•</span>
          <span>Value Range: {minValue.toLocaleString()} - {maxValue.toLocaleString()}</span>
          <span>•</span>
          <span>Total Sum: {data.reduce((sum, item) => sum + (Number(item[valueKey]) || 0), 0).toLocaleString()}</span>
        </div>
      </div>
    </div>
  );
};

const HeatmapView: React.FC<{ data: TransformedData[], chartData: ChartData }> = ({ data, chartData }) => {
  if (!data || data.length === 0 || !chartData || !chartData.matrix) return <p>No data available</p>;

  const { x_labels, y_labels, matrix } = chartData;

  if (!x_labels || !y_labels || !matrix || matrix.length === 0 || matrix[0].length === 0) {
    return <p>No valid data for heatmap visualization</p>;
  }

  const maxValue = Math.max(...matrix.flat().map(val => Number(val) || 0));
  const minValue = Math.min(...matrix.flat().map(val => Number(val) || 0));

  const getColor = (value: number) => {
    if (maxValue === minValue) return "rgba(136, 132, 216, 0.5)"; // Default color if no variation
    const ratio = (value - minValue) / (maxValue - minValue);
    const r = Math.round(255 * (1 - ratio));
    const g = Math.round(255 * ratio);
    return `rgb(${r}, ${g}, 132)`;
  };

  // Dynamic cell size based on number of labels for better alignment
  const cellWidth = Math.min(60, 800 / (x_labels.length + 1)); // Ensure cells fit within reasonable width
  const cellHeight = Math.min(60, 600 / (y_labels.length + 1)); // Ensure cells fit within reasonable height
  const labelPadding = 10; // Padding for labels
  const xLabelHeight = 60; // Height reserved for x-axis labels
  const yLabelWidth = 120; // Width reserved for y-axis labels
  const svgWidth = x_labels.length * cellWidth + yLabelWidth + labelPadding * 2;
  const svgHeight = y_labels.length * cellHeight + xLabelHeight + labelPadding * 2;

  return (
    <>
      {/* <div className="mb-2 text-sm text-gray-600 dark:text-gray-400 text-center">
        Heatmap of Data Distribution
      </div> */}
      <div className="flex justify-center items-center w-full mt-1">
        <ResponsiveContainer width="100%" height={svgHeight + 20} className="w-full mt-1 mx-auto my-auto">
          <svg
            width={svgWidth}
            height={svgHeight}
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          >
            {x_labels.map((label, idx) => (
              <text
                key={`x-label-${idx}`}
                x={yLabelWidth + idx * cellWidth + cellWidth / 2}
                y={labelPadding + 35 - 20}
                textAnchor="end"
                fill="#9CA3AF"
                fontSize={Math.min(12, cellWidth / 5)} // Dynamic font size
                transform={`rotate(-30, ${yLabelWidth + idx * cellWidth + cellWidth / 2}, ${labelPadding + 30})`}
              >
                {label.length > 12 ? label.substring(0, 12) + "..." : label}
              </text>
            ))}
            {/* Y-axis labels */}
            {y_labels.map((label, idx) => (
              <text
                key={`y-label-${idx}`}
                x={yLabelWidth - labelPadding}
                y={xLabelHeight + idx * cellHeight + cellHeight / 2}
                textAnchor="end"
                fill="#9CA3AF"
                fontSize={Math.min(12, cellHeight / 5)} // Dynamic font size
              >
                {label.length > 15 ? label.substring(0, 15) + "..." : label}
              </text>
            ))}
            {/* Heatmap cells */}
            {matrix.map((row, rowIdx) =>
              row.map((value, colIdx) => (
                <rect
                  key={`cell-${rowIdx}-${colIdx}`}
                  x={yLabelWidth + colIdx * cellWidth}
                  y={xLabelHeight + rowIdx * cellHeight}
                  width={cellWidth}
                  height={cellHeight}
                  fill={getColor(value)}
                  stroke="#fff"
                  strokeWidth={1}
                  className="cursor-pointer hover:opacity-80"
                >
                  <title>{`${y_labels[rowIdx]} vs ${x_labels[colIdx]}: ${value}`}</title>
                </rect>
              ))
            )}
            {/* Optional: Display values inside cells if space allows */}
            {matrix.map((row, rowIdx) =>
              row.map((value, colIdx) => (
                cellWidth > 30 && cellHeight > 30 && (
                  <text
                    key={`value-${rowIdx}-${colIdx}`}
                    x={yLabelWidth + colIdx * cellWidth + cellWidth / 2}
                    y={xLabelHeight + rowIdx * cellHeight + cellHeight / 2}
                    textAnchor="middle"
                    fill="#fff"
                    fontSize={Math.min(10, cellWidth / 6)}
                    dominantBaseline="middle"
                  >
                    {Number(value) >= 1000
                      ? (Number(value) / 1000).toFixed(1) + "k"
                      : Number(value).toFixed(1)}
                  </text>
                )
              ))
            )}
          </svg>
        </ResponsiveContainer>
      </div>
    </>
  );
};

const BubbleChartView: React.FC<{ data: TransformedData[], height?: number | string }> = ({ data, height = 300 }) => {
  if (!data || data.length === 0) return <p>No data available</p>;

  const maxSize = Math.max(...data.map(item => Number(item.size) || 0));
  const minSize = Math.min(...data.map(item => Number(item.size) || 0));

  // Normalize size for better visualization
  const sizeRange = maxSize === minSize ? 1 : maxSize - minSize;
  const scaleSize = (size: number) => {
    const minRadius = 5;
    const maxRadius = 30;
    return minRadius + ((size - minSize) / sizeRange) * (maxRadius - minRadius);
  };

  return (
    <div className="w-full">
      {/* <div className="mb-4 text-sm text-gray-600 dark:text-gray-400 text-center">
        Bubble Chart Visualization
      </div> */}
      <ResponsiveContainer width="100%" height={height}>
        <ScatterChart margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
          <XAxis
            dataKey="x"
            type="number"
            name="X Axis"
            unit=""
            tickFormatter={(value) => value.toLocaleString()}
          />
          <YAxis
            dataKey="y"
            type="number"
            name="Y Axis"
            unit=""
            tickFormatter={(value) => value.toLocaleString()}
          />
          <ZAxis
            dataKey="size"
            range={[50, 1000]} // Adjust range for bubble sizes
            name="Size"
            unit=""
          />
          <Tooltip
            formatter={(value, name, props) => {
              if (name === "size") {
                return [props.payload.size.toLocaleString(), "Size"];
              }
              return [value.toLocaleString(), name];
            }}
            content={({ payload }) => {
              if (payload && payload.length > 0) {
                const { x, y, size, label } = payload[0].payload;
                return (
                  <div className="bg-white dark:bg-gray-800 p-2 border border-gray-300 dark:border-gray-600 rounded shadow">
                    <p className="text-sm"><strong>Label:</strong> {label}</p>
                    <p className="text-sm"><strong>X:</strong> {x.toLocaleString()}</p>
                    <p className="text-sm"><strong>Y:</strong> {y.toLocaleString()}</p>
                    <p className="text-sm"><strong>Size:</strong> {size.toLocaleString()}</p>
                  </div>
                );
              }
              return null;
            }}
          />
          <Legend />
          <Scatter
            name="Data"
            data={data}
            fill={getColorForIndex(0)} // Fixed: Use consistent color
            shape="circle"
          >
            {data.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={getColorForIndex(index)} />
            ))}
          </Scatter>
        </ScatterChart>
      </ResponsiveContainer>
    </div>
  );
};

const DynamicChart: React.FC<DynamicChartProps> = ({
  rawData,
  chart_type,
  chartConfig,
  height = 300
}) => {
  let data: TransformedData[] = [];
  let actualChartType: ChartType = chart_type || "bar";
  if (chartConfig && chartConfig.data) {
    if (Array.isArray(chartConfig.data)) {
      if (chartConfig.data.length > 0) {
        if (chartConfig.chart_type === "card") {
          data = transformDataFromAPI(chartConfig.data, chartConfig.chart_type);
        } else {
          data = transformDataFromAPI(chartConfig.data[0], chartConfig.chart_type);
        }
      }
    } else {
      // Handle case where data is a single object (not array)
      data = transformDataFromAPI(chartConfig.data, chartConfig.chart_type);
    }
    actualChartType = chartConfig.chart_type;
  } else if (rawData) {
    data = transformData(rawData);
  }

  if (!data || data.length === 0) {
    return <p className="text-center text-gray-500 py-8">No data available</p>;
  }

  const keys = data.length > 0
    ? Object.keys(data[0]).filter(
      (k) => k !== "label" && k !== "month" && typeof data[0][k] === "number"
    )
    : [];

  const barColors = React.useMemo(() => {
    const keyString = keys.sort().join('|');
    return keys.map((key, idx) => getConsistentColor(key, idx));
  }, [keys.join('|')]);

  const renderBars = (stacked = false) =>
    keys.map((key, idx) => (
      <Bar
        key={key}
        dataKey={key}
        name={safeFormatKey(key)}
        stackId={stacked ? "stack" : undefined}
        fill={barColors[idx]}
      >
        {keys.length === 1 && data.map((_, dataIdx) => (
          <Cell key={`cell-${dataIdx}`} fill={getColorForIndex(dataIdx)} />
        ))}
      </Bar>
    ));

  const renderLines = () =>
    keys.map((key, idx) => (
      <Line
        key={key}
        type="monotone"
        dataKey={key}
        name={safeFormatKey(key)}
        stroke={barColors[idx]}
        strokeWidth={2}
        dot={{ r: 4 }}
      />
    ));

  const renderPieCells = () =>
    data.map((entry, idx) => (
      <Cell key={`cell-${idx}`} fill={getColorForIndex(idx)} />
    ));

  switch (actualChartType) {
    case "bar":
      return (
        <ResponsiveContainer width="100%" height={height}>
          <BarChart
            data={data}
            margin={{ top: 20, right: 30, left: 20, bottom: 5 }}
            maxBarSize={data.length === 1 ? 100 : undefined}
            barCategoryGap={data.length === 1 ? "20%" : "10%"}
          >
            <XAxis
              dataKey="label"
              angle={-45}
              textAnchor="end"
              interval={0}
              dy={10}
              height={80}
              tick={{ fontSize: 12 }}
              axisLine={data.length === 1}
              tickLine={data.length === 1}
            />
            <YAxis />
            <Tooltip formatter={(val, name) => [val, safeFormatKey(name as string)]} />
            <Legend />
            {renderBars(false)}
          </BarChart>
        </ResponsiveContainer>
      );

    case "vertical_bar":
      return (
        <ResponsiveContainer width="100%" height={height}>
          <BarChart
            layout="vertical"
            data={data}
            margin={{ top: 20, right: 30, left: 150, bottom: 5 }}
            maxBarSize={data.length === 1 ? 100 : undefined}
            barCategoryGap={data.length === 1 ? "20%" : "10%"}
          >
            <YAxis dataKey="label" type="category" />
            <XAxis type="number" />
            <Tooltip formatter={(val, name) => [val, safeFormatKey(name as string)]} />
            <Legend />
            {renderBars(false)}
          </BarChart>
        </ResponsiveContainer>
      );

    case "stacked_bar":
      return (
        <ResponsiveContainer width="100%" height={height}>
          <BarChart data={data} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
            <XAxis dataKey="label"
              angle={-45}
              textAnchor="end"
              interval={0}
              dy={10} // Move label down to align with bars
              height={80} // Increase height for vertical labels
              tick={{ fontSize: 12 }}
            />
            <YAxis />
            <Tooltip formatter={(val, name) => [val, safeFormatKey(name as string)]} />
            <Legend />
            {renderBars(true)}
          </BarChart>
        </ResponsiveContainer>
      );

    case "grouped_bar":
      return (
        <ResponsiveContainer width="100%" height={height}>
          <BarChart data={data} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
            <XAxis dataKey="label"
              angle={-45}
              textAnchor="end"
              interval={0}
              dy={2} // Move label down to align with bars
              height={80} // Increase height for vertical labels
              tick={{ fontSize: 12 }}
            />
            <YAxis />
            <Tooltip formatter={(val, name) => [val, safeFormatKey(name as string)]} />
            <Legend />
            {renderBars(false)}
          </BarChart>
        </ResponsiveContainer>
      );

    case "line":
      return (
        <ResponsiveContainer width="100%" height={height}>
          <LineChart data={data} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
            <XAxis dataKey="label" />
            <YAxis />
            <Tooltip formatter={(val, name) => [val, safeFormatKey(name as string)]} />
            <Legend />
            {renderLines()}
          </LineChart>
        </ResponsiveContainer>
      );

    case "trendline": {
      const valueKey = keys[0];
      const trendData = computeTrendline(data, valueKey, "label");

      return (
        <ResponsiveContainer width="100%" height={height}>
          <LineChart data={trendData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
            <XAxis dataKey="label" />
            <YAxis />
            <Tooltip formatter={(val, name) => [val, safeFormatKey(name as string)]} />
            <Legend />
            <Line
              type="monotone"
              dataKey={valueKey}
              name={safeFormatKey(valueKey)}
              stroke={getCssVariableColor(0)}
              strokeWidth={2}
              dot={{ r: 4 }}
            />
            <Line
              type="monotone"
              dataKey="trend"
              name="Trendline"
              stroke="#ff0000"
              strokeDasharray="5 5"
              strokeWidth={2}
              dot={false}
            />
          </LineChart>
        </ResponsiveContainer>
      );
    }

    case "pie": {
      const valueKey = keys[0] || "value";
      return (
        <ResponsiveContainer width="100%" height={height}>
          <PieChart>
            <Pie
              data={data}
              dataKey={valueKey}
              nameKey="label"
              cx="50%"
              cy="50%"
              innerRadius={60}
              outerRadius={100}
              paddingAngle={2}
              cornerRadius={5}
              label={({ label, percent }) => `${label}: ${(percent * 100).toFixed(1)}%`}
            >
              {renderPieCells()}
            </Pie>
            <Tooltip formatter={(val, name) => [val, safeFormatKey(name as string)]} />
            <Legend />
          </PieChart>
        </ResponsiveContainer>
      );
    }

    case "table":
      return (
        <DataTable
          data={data as { [key: string]: string | number | undefined }[]}
          columns={chartConfig?.data[0]?.columns}
        />
      );

    case "card":
      return <CardView data={data} />;

    case "treemap":
      return <TreemapView data={data} height={height} />;

    case "map":
      return <MapView data={data} />;

    case "heatmap":
      return <HeatmapView data={data} chartData={chartConfig?.data[0] || {}} />;

    case "bubble":
      return <BubbleChartView data={data} height={height} />;

    default:
      return <p className="text-center text-gray-500 py-8">Unsupported chart type: {actualChartType}</p>;
  }
};

export default DynamicChart;