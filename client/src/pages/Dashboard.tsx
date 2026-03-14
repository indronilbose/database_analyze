import React, { useState } from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer } from 'recharts';
import { Calendar, Download, Star, ChevronDown, Menu, X, Database, BarChart3 } from 'lucide-react';
import { Card } from '@/components/ui/card';

const Dashboard = () => {
  const [startDate, setStartDate] = useState('13-09-2025');
  const [endDate, setEndDate] = useState('13-09-2025');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [selectedDatabase, setSelectedDatabase] = useState('All Databases');

  const CircularProgress = ({ percentage, size = 120, strokeWidth = 10, color = '#3B82F6', bgColor = '#E5E7EB', label, subLabel }) => {
    const radius = (size - strokeWidth) / 2;
    const circumference = radius * 2 * Math.PI;
    const offset = circumference - (percentage / 100) * circumference;

    return (
      <div className="relative inline-flex items-center justify-center">
        <svg width={size} height={size} className="transform -rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={bgColor}
            strokeWidth={strokeWidth}
            fill="none"
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke={color}
            strokeWidth={strokeWidth}
            fill="none"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xl font-bold">{percentage}%</span>
          {label && <span className="text-xs text-center">{label}</span>}
        </div>
      </div>
    );
  };

  const ProgressBar = ({ label, value, maxValue = 5, color, showStar = true, showPercentage = false }) => {
    const percentage = (value / maxValue) * 100;
    return (
      <div className="flex items-center gap-2 sm:gap-3 mb-3">
        <div className="w-16 sm:w-20 text-xs sm:text-sm flex-shrink-0">{label}</div>
        <div className="flex-1 min-w-0">
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div
              className="h-2 rounded-full transition-all duration-300"
              style={{
                width: `${percentage}%`,
                backgroundColor: color
              }}
            />
          </div>
        </div>
        <div className="flex items-center gap-1 w-10 sm:w-12 flex-shrink-0">
          <span className="text-xs sm:text-sm font-medium">{value}</span>
          {showStar && <Star size={10} className="sm:w-3 sm:h-3 text-yellow-400 fill-current" />}
          {showPercentage && <span className="text-xs text-gray-500">%</span>}
        </div>
      </div>
    );
  };

  const DatabaseSelector = () => (
    <div className="flex items-center gap-2  px-3 py-2 rounded border dark:border-gray-700">
      <Database size={16} className="" />
      <select
        value={selectedDatabase}
        onChange={(e) => setSelectedDatabase(e.target.value)}
        className="bg-transparent dark:bg-black text-sm outline-none cursor-pointer dark:text-white"
      >
        <option>All Databases</option>
        <option>MongoDB</option>
        <option>PostgreSQL</option>
        <option>MySQL</option>
        <option>MS SQL</option>
        <option>MariaDB</option>
      </select>
    </div>
  );

  return (
    <div className="min-h-screen">
 
      <div className="lg:hidden  shadow-sm p-4 flex items-center justify-between">
        <h1 className="text-[15px] font-bold  truncate">CXO Executive Dashboard</h1>
        <div className="flex items-center gap-2">
          <BarChart3 size={20} className="text-blue-600" />
        </div>
      </div>

      <div className="p-3 sm:p-4 lg:p-6">
     
        <div className="hidden lg:flex justify-between items-center mb-6">
          <div className="flex items-center gap-3">
            <div className="bg-gradient-to-r from-blue-600 to-purple-600 p-2 rounded-lg">
              <BarChart3 size={24} className="text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold ">CXO Executive Dashboard</h1>
              <p className="text-sm">Multi-Database Analytics & Performance Insights</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <DatabaseSelector />
            <div className="flex items-center gap-2  px-3 py-2 rounded border">
              <span className="text-sm">{startDate}</span>
              <ChevronDown size={16} className="text-gray-400" />
            </div>
            <div className="flex items-center gap-2  px-3 py-2 rounded border">
              <span className="text-sm">{endDate}</span>
              <ChevronDown size={16} className="text-gray-400" />
            </div>
            <button className="bg-gradient-to-r from-blue-500 to-blue-600 text-white px-6 py-2 rounded flex items-center gap-2 hover:from-blue-600 hover:to-blue-700 font-medium transition-all">
              <Download size={16} />
              EXPORT
            </button>
          </div>
        </div>

        {/* Mobile Date Controls */}
        <div className="lg:hidden flex flex-col sm:flex-row gap-2 sm:gap-3 mb-4">
          <DatabaseSelector />
          <div className="flex items-center gap-2 px-3 py-2 rounded border flex-1 ">
            <span className="text-sm">{startDate}</span>
            <ChevronDown size={16} className="text-gray-400 ml-auto" />
          </div>
          <div className="flex items-center gap-2 px-3 py-2 rounded border flex-1 ">
            <span className="text-sm">{endDate}</span>
            <ChevronDown size={16} className="text-gray-400 ml-auto" />
          </div>
          <button className="bg-blue-500 text-white px-4 py-2 rounded flex items-center justify-center gap-2 hover:bg-blue-600 font-medium">
            <Download size={16} />
            <span className="hidden sm:inline">EXPORT</span>
          </button>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 lg:gap-6">
     
          <div className="xl:col-span-8 space-y-4 lg:space-y-6">
       
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-6">
          
              <Card className=" p-4 lg:p-6 rounded-xl shadow-sm border">
                <div className="flex items-center gap-3 mb-4 lg:mb-6">
                  <div className="bg-gradient-to-r from-green-100 to-emerald-100 text-green-600 p-2 lg:p-3 rounded-full">
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      className="h-4 w-4 lg:h-5 lg:w-5"
                      fill="currentColor"
                      viewBox="0 0 20 20"
                    >
                      <path d="M2 11a1 1 0 011-1h2a1 1 0 011 1v5a1 1 0 01-1 1H3a1 1 0 01-1-1v-5zM8 7a1 1 0 011-1h2a1 1 0 011 1v9a1 1 0 01-1 1H9a1 1 0 01-1-1V7zM14 4a1 1 0 011-1h2a1 1 0 011 1v12a1 1 0 01-1 1h-2a1 1 0 01-1-1V4z" />
                    </svg>
                  </div>
                  <div>
                    <div className="text-xl lg:text-2xl font-bold ">$2.4M</div>
                    <div className="text-sm ">Total Revenue</div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 lg:gap-4 text-center">
                  <div>
                    <div className="relative w-10 h-10 lg:w-12 lg:h-12 mx-auto mb-2">
                      <svg className="absolute top-0 left-0 w-full h-full" viewBox="0 0 36 36">
                        <path
                          className="text-gray-200"
                          d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="3"
                        />
                        <path
                          className="text-green-500"
                          d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="3"
                          strokeDasharray="65, 100"
                        />
                      </svg>
                      <div className="absolute inset-0 flex items-center justify-center text-xs font-bold text-green-500">
                        65%
                      </div>
                    </div>
                    <div className="text-sm font-semibold ">$1.56M</div>
                    <div className="text-xs ">High Growth</div>
                  </div>

                  <div>
                    <div className="relative w-10 h-10 lg:w-12 lg:h-12 mx-auto mb-2">
                      <svg className="absolute top-0 left-0 w-full h-full" viewBox="0 0 36 36">
                        <path
                          className="text-gray-200"
                          d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="3"
                        />
                        <path
                          className="text-blue-500"
                          d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="3"
                          strokeDasharray="25, 100"
                        />
                      </svg>
                      <div className="absolute inset-0 flex items-center justify-center text-xs font-bold text-blue-500">
                        25%
                      </div>
                    </div>
                    <div className="text-sm font-semibold ">$0.6M</div>
                    <div className="text-xs ">Stable</div>
                  </div>

                  <div>
                    <div className="relative w-10 h-10 lg:w-12 lg:h-12 mx-auto mb-2">
                      <svg className="absolute top-0 left-0 w-full h-full" viewBox="0 0 36 36">
                        <path
                          className="text-gray-200"
                          d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="3"
                        />
                        <path
                          className="text-red-500"
                          d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="3"
                          strokeDasharray="10, 100"
                        />
                      </svg>
                      <div className="absolute inset-0 flex items-center justify-center text-xs font-bold text-red-500">
                        10%
                      </div>
                    </div>
                    <div className="text-sm font-semibold ">$0.24M</div>
                    <div className="text-xs ">Declining</div>
                  </div>
                </div>
              </Card>

         
              <Card className=" p-4 lg:p-6 rounded-xl shadow-sm border">
                <h2 className="text-lg lg:text-xl font-semibold  mb-4">Business Units Performance</h2>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 lg:gap-4 text-center text-sm mt-4 lg:mt-8">
                  <div>
                    <div className="text-lg lg:text-xl mb-1">📊</div>
                    <div className="font-semibold text-sm lg:text-base ">85%</div>
                    <div className="text-xs ">Analytics</div>
                  </div>
                  <div>
                    <div className="text-lg lg:text-xl mb-1">💼</div>
                    <div className="font-semibold text-sm lg:text-base ">92%</div>
                    <div className="text-xs ">Sales</div>
                  </div>
                  <div>
                    <div className="text-lg lg:text-xl mb-1">🎯</div>
                    <div className="font-semibold text-sm lg:text-base ">78%</div>
                    <div className="text-xs ">Marketing</div>
                  </div>
                  <div className="col-span-1 sm:col-span-1">
                    <div className="text-lg lg:text-xl mb-1">⚙️</div>
                    <div className="font-semibold text-sm lg:text-base ">88%</div>
                    <div className="text-xs ">Operations</div>
                  </div>
                  <div className="col-span-2 sm:col-span-1">
                    <div className="text-lg lg:text-xl mb-1">👥</div>
                    <div className="font-semibold text-sm lg:text-base ">94%</div>
                    <div className="text-xs ">HR</div>
                  </div>
                </div>
              </Card>
            </div>

            {/* Middle Row - Charts */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 lg:gap-6">
              {/* Budget Allocation */}
              <Card className=" p-4 lg:p-6 rounded-lg shadow-sm border">
                <h3 className="text-lg font-semibold  mb-4">Budget Allocation</h3>
                <div className="relative w-full h-40 sm:h-48 lg:h-56">
                  {/* Operations - Main circle (largest) */}
                  <div className="absolute left-0 bottom-0 w-32 h-32 sm:w-20 sm:h-20 lg:w-28 lg:h-28 bg-blue-500 rounded-full flex items-center justify-center text-white text-center">
                    <div>
                      <div className="text-sm sm:text-sm lg:text-xl font-bold">45%</div>
                      <div className="text-xs">OPERATIONS</div>
                    </div>
                  </div>

                  {/* R&D - Top right */}
                  <div className="absolute right-10 sm:right-8 lg:right-12 top-0 w-20 h-20 sm:w-16 sm:h-16 lg:w-24 lg:h-24 bg-purple-500 rounded-full flex items-center justify-center text-white text-center">
                    <div>
                      <div className="text-xs sm:text-sm lg:text-lg font-bold">30%</div>
                      <div className="text-xs">R&D</div>
                    </div>
                  </div>

                  {/* Marketing - Bottom right */}
                  <div className="absolute right-0 bottom-2 sm:bottom-4 w-20 h-20 sm:w-40 sm:h-40 lg:w-20 lg:h-20 bg-green-500 rounded-full flex items-center justify-center text-white text-center">
                    <div>
                      <div className="text-xs sm:text-xs lg:text-sm font-bold">25%</div>
                      <div className="text-xs">MARKETING</div>
                    </div>
                  </div>
                </div>
              </Card>

              {/* KPI Score */}
              <Card className=" p-4 lg:p-6 rounded-lg shadow-sm border">
                <h3 className="text-lg font-semibold  mb-4">Overall KPI Score</h3>
                <div className="flex justify-center mb-4">
                  <CircularProgress percentage={87} size={100} color="#10B981" label={'KPI'} subLabel={''} />
                </div>
                <div className="text-center space-y-1">
                  <div className="flex items-center justify-center gap-2 text-xs">
                    <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                    <span className="">Exceeding 45%</span>
                  </div>
                  <div className="flex items-center justify-center gap-2 text-xs">
                    <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                    <span className="">Meeting 42%</span>
                  </div>
                  <div className="flex items-center justify-center gap-2 text-xs">
                    <div className="w-2 h-2 bg-red-500 rounded-full"></div>
                    <span className="">Below Target 13%</span>
                  </div>
                </div>
              </Card>

              {/* Efficiency Score */}
              <Card className=" p-4 lg:p-6 rounded-lg shadow-sm border md:col-span-2 lg:col-span-1">
                <h3 className="text-lg font-semibold  mb-4">Efficiency Score</h3>
                <div className="flex justify-center">
                  <CircularProgress percentage={73} size={100} color="#F59E0B" label={'Efficiency'} subLabel={''} />
                </div>
              </Card>
            </div>

            {/* Bottom Row */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-6">
              {/* Database Performance Metrics */}
              <Card className=" p-4 lg:p-6 rounded-lg shadow-sm border">
                <h3 className="text-lg font-semibold  mb-4">Database Performance Metrics</h3>
                <div className="space-y-3">
                  <ProgressBar label="MongoDB" value={4.2} color="#10B981" />
                  <ProgressBar label="PostgreSQL" value={4.5} color="#3B82F6" />
                  <ProgressBar label="MySQL" value={3.8} color="#F59E0B" />
                  <ProgressBar label="MsSql" value={3.2} color="#EF4444" />
                  <ProgressBar label="MariaDB" value={4.1} color="#a59eb8ff" />
                  <ProgressBar label="Response Time" value={3.2} color="#EF4444" />
                </div>
              </Card>

              {/* System Analytics */}
              <Card className=" p-4 lg:p-6 rounded-lg shadow-sm border">
                <h3 className="text-lg font-semibold  mb-4">System Analytics</h3>
                <div className="space-y-3">
                  <ProgressBar label="Query Performance" value={4.1} color="#3B82F6" />
                  <ProgressBar label="Data Processing" value={3.9} color="#3B82F6" />
                  <ProgressBar label="API Response" value={4.3} color="#3B82F6" />
                  <ProgressBar label="System Uptime" value={4.7} color="#3B82F6" />
                  <ProgressBar label="Security Score" value={4.4} color="#3B82F6" />
                </div>
              </Card>
            </div>
          </div>

          {/* Right Sidebar */}
          <div className="xl:col-span-4 space-y-4 lg:space-y-6">
            {/* Database Utilization */}
            <div className="grid grid-cols-2 sm:grid-cols-2 xl:grid-cols-2 gap-4">
              <Card className=" p-4 rounded-xl shadow-sm border">
                <h2 className="text-sm font-semibold  mb-4">Database Utilization</h2>
                <div className="mb-6">
                  <div className="flex justify-between text-xs mb-2">
                    <span className="text-[#39dccf] font-semibold">ACTIVE</span>
                    <span>85%</span>
                  </div>
                  <div className="w-full bg-gray-200 h-2 rounded-full">
                    <div className="bg-[#39dccf] h-2 rounded-full" style={{ width: "85%" }} />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-xs mb-2">
                    <span className="text-[#f74f6d] font-semibold">IDLE</span>
                    <span>15%</span>
                  </div>
                  <div className="w-full bg-gray-200 h-2 rounded-full">
                    <div className="bg-[#f74f6d] h-2 rounded-full" style={{ width: "15%" }} />
                  </div>
                </div>
              </Card>

              <Card className=" p-4 rounded-xl shadow-sm border">
                <div className="flex items-center space-x-4 mb-4">
                  <div className="bg-blue-500 text-white p-2 rounded-full text-sm">📊</div>
                  <div>
                    <div className="text-lg font-bold ">
                      4.8 <span className="text-yellow-400">★</span>
                    </div>
                    <div className="text-xs ">Analytics Score</div>
                  </div>
                </div>
                <div className="flex items-center space-x-4">
                  <div className="bg-green-500 text-white p-2 rounded-full text-sm">🎯</div>
                  <div>
                    <div className="text-lg font-bold ">
                      4.3 <span className="text-yellow-400">★</span>
                    </div>
                    <div className="text-xs ">Goal Achievement</div>
                  </div>
                </div>
              </Card>
            </div>

            {/* Strategic Recommendations */}
            <Card className=" p-4 rounded-lg shadow-sm border">
              <h3 className="font-semibold  mb-4">Strategic Recommendations</h3>
              <div className="flex flex-wrap gap-2 text-xs sm:text-sm">
                <span className="text-blue-600 bg-blue-50 px-2 py-1 rounded">Optimize Database Queries</span>
                <span className="text-green-600 bg-green-50 px-2 py-1 rounded">Scale Infrastructure</span>
                <span className="text-purple-600 bg-purple-50 px-2 py-1 rounded">Implement AI Analytics</span>
                <span className="text-orange-600 bg-orange-50 px-2 py-1 rounded font-semibold">Enhance Security Protocols</span>
                <span className="text-red-500 bg-red-50 px-2 py-1 rounded">Monitor Performance</span>
                <span className="text-cyan-600 bg-cyan-50 px-2 py-1 rounded">Cloud Migration</span>
                <span className="text-indigo-600 bg-indigo-50 px-2 py-1 rounded">Data Governance</span>
              </div>
            </Card>

            {/* System Health & Strategic Factors */}
            <Card className=" p-4 lg:p-4 rounded-lg shadow-sm border">
              <h3 className="font-semibold  mb-2">System Health</h3>
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-sm">Server Uptime</span>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star key={star} size={14} className={star <= 5 ? "text-yellow-400 fill-current" : "text-gray-300"} />
                    ))}
                    <span className="ml-2 text-sm font-medium">99.9%</span>
                  </div>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm">Data Integrity</span>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star key={star} size={14} className={star <= 4 ? "text-yellow-400 fill-current" : "text-gray-300"} />
                    ))}
                    <span className="ml-2 text-sm font-medium">98.5%</span>
                  </div>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm">Security Score</span>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star key={star} size={14} className={star <= 5 ? "text-yellow-400 fill-current" : "text-gray-300"} />
                    ))}
                    <span className="ml-2 text-sm font-medium">97.2%</span>
                  </div>
                </div>
              </div>

              <h3 className="font-semibold  mb-4 mt-3">Key Decision Factors</h3>
              <div className="flex justify-center mb-4">
                <div className="relative">
                  <div className="w-32 h-32 sm:w-40 sm:h-40">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={[
                            { value: 32, color: '#3B82F6' },
                            { value: 28, color: '#10B981' },
                            { value: 25, color: '#F59E0B' },
                            { value: 15, color: '#EF4444' }
                          ]}
                          cx="50%"
                          cy="50%"
                          innerRadius={30}
                          outerRadius={60}
                          dataKey="value"
                        >
                          <Cell fill="#3B82F6" />
                          <Cell fill="#10B981" />
                          <Cell fill="#F59E0B" />
                          <Cell fill="#EF4444" />
                        </Pie>
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="absolute top-2 right-2 text-xs">32%</div>
                  <div className="absolute top-8 left-0 text-xs">28%</div>
                  <div className="absolute bottom-2 left-2 text-xs">25%</div>
                  <div className="absolute bottom-8 right-0 text-xs">15%</div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 bg-blue-500 rounded-full flex-shrink-0"></div>
                  <span>Technology</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 bg-green-500 rounded-full flex-shrink-0"></div>
                  <span>Market Strategy</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 bg-yellow-500 rounded-full flex-shrink-0"></div>
                  <span>Financial Planning</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 bg-red-500 rounded-full flex-shrink-0"></div>
                  <span>Risk Management</span>
                </div>
              </div>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;