import React, { useRef, useState } from 'react';
import { X, Download, Maximize2 } from 'lucide-react';
import html2canvas from 'html2canvas';
import { toPng, toJpeg } from 'html-to-image';
import DynamicChart from './DynamicChart';
import { useTheme } from '@/components/ui/themeProvider';

interface ChartData {
    labels?: (string | number)[];
    data_series?: Array<{
        name: string;
        values: (string | number)[];
    }>;
    columns?: string[];
    rows?: Record<string, any>[];
}

interface ChartConfig {
    chart_type: "bar" | "stacked_bar" | "grouped_bar" | "line" | "pie" | "trendline" | "table" | "card";
    data: ChartData[];
    description?: string;
}

interface ChartModalProps {
    isOpen: boolean;
    onClose: () => void;
    chartConfig: ChartConfig;
    title?: string;
}

const ChartModal: React.FC<ChartModalProps> = ({
    isOpen,
    onClose,
    chartConfig,
    title = "Chart View"
}) => {
    const chartRef = useRef<HTMLDivElement>(null);
    const [isDownloading, setIsDownloading] = useState(false);
    const { theme } = useTheme();

    const isDark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);

    const downloadChart = async (format: 'png' | 'jpg' = 'png') => {
        if (!chartRef.current) return;

        setIsDownloading(true);
        try {
            const node = chartRef.current;
            // Ensure chart fully rendered before capture
            await new Promise(requestAnimationFrame);
            await new Promise((res) => setTimeout(res, 50));

            const bg = isDark ? '#111827' : '#ffffff';
            let dataUrl: string;

            if (format === 'png') {
                dataUrl = await toPng(node, {
                    pixelRatio: 2,
                    cacheBust: true,
                    backgroundColor: bg,
                    style: { backgroundColor: bg },
                });
            } else {
                dataUrl = await toJpeg(node, {
                    pixelRatio: 2,
                    cacheBust: true,
                    backgroundColor: bg,
                    style: { backgroundColor: bg },
                    quality: 0.95,
                });
            }

            const link = document.createElement('a');
            link.download = `chart-${Date.now()}.${format}`;
            link.href = dataUrl;
            link.click();
        } catch (error) {
            // Fallback to html2canvas if html-to-image fails
            try {
                const canvas = await html2canvas(chartRef.current!, {
                    background: isDark ? '#111827' : '#ffffff',
                    // scale: 2,
                    logging: false,
                    useCORS: true,
                    allowTaint: true,
                });
                const link = document.createElement('a');
                link.download = `chart-${Date.now()}.${format}`;
                link.href = canvas.toDataURL(`image/${format}`, 0.95);
                link.click();
            } catch (fallbackError) {
                console.error('Error downloading chart:', fallbackError);
            }
        } finally {
            setIsDownloading(false);
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 animate-fade-in p-4 scrollable-content">
            <div className={`w-full max-w-6xl max-h-[90vh] rounded-2xl shadow-2xl overflow-hidden ${isDark ? 'bg-gray-900/95 border-gray-700/50' : 'bg-white/95 border-gray-200/50'
                } border backdrop-blur-xl`}>

                {/* Header */}
                <div className={`flex justify-between items-center p-6 border-b ${isDark ? 'border-gray-700/50 bg-gray-800/50' : 'border-gray-200/50 bg-gray-50/50'
                    }`}>
                    <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center">
                            <Maximize2 size={16} className="text-white" />
                        </div>
                        <div>
                            <h2 className={`text-xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                {title}
                            </h2>
                            {chartConfig.description && (
                                <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
                                    {chartConfig.description}
                                </p>
                            )}
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        {/* Download Dropdown */}
                        <div className="relative group">
                            <button
                                disabled={isDownloading}
                                className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-all duration-200 ${isDownloading
                                    ? 'opacity-50 cursor-not-allowed'
                                    : isDark
                                        ? 'bg-[#00437A] hover:bg-[#00325A] text-white'
                                        : 'bg-[#00437A] hover:bg-[#005499] text-white'

                                    } shadow-lg hover:shadow-xl`}
                            >
                                <Download size={16} />
                                <span className="font-medium">
                                    {isDownloading ? 'Downloading...' : 'Download'}
                                </span>
                            </button>

                            {/* Dropdown Menu */}
                            <div className={`absolute right-0 top-full mt-2 w-40 rounded-lg shadow-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-10 ${isDark ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'
                                } border`}>
                                <button
                                    onClick={() => downloadChart('png')}
                                    disabled={isDownloading}
                                    className={`w-full text-left px-4 py-3 text-sm hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors ${isDark ? 'text-white' : 'text-gray-900'
                                        }`}
                                >
                                    Download as PNG
                                </button>
                                <button
                                    onClick={() => downloadChart('jpg')}
                                    disabled={isDownloading}
                                    className={`w-full text-left px-4 py-3 text-sm hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors ${isDark ? 'text-white' : 'text-gray-900'
                                        }`}
                                >
                                    Download as JPG
                                </button>
                            </div>
                        </div>

                        <button
                            onClick={onClose}
                            className={`p-2 rounded-lg transition-colors group ${isDark ? 'hover:bg-gray-700 text-gray-400 hover:text-white' : 'hover:bg-gray-100 text-gray-600 hover:text-gray-900'
                                }`}
                        >
                            <X size={20} className="group-hover:scale-110 transition-transform" />
                        </button>
                    </div>
                </div>

                {/* Chart Content */}
                <div className="p-6 overflow-auto max-h-[calc(90vh-120px)]">
                    <div
                        ref={chartRef}
                        className={`w-full min-h-[400px] rounded-lg p-6 ${isDark ? 'bg-gray-800/50' : 'bg-gray-50/50'
                            }`}
                    >
                        <DynamicChart chartConfig={chartConfig} />
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ChartModal;