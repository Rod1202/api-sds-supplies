"use client";

import { useState, useEffect, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Bar,
  BarChart,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
  Sector,
  LabelList
} from 'recharts';
import { PieSectorDataItem } from "recharts/types/polar/Pie"
import { ArrowUpDown, TrendingUp, Download } from 'lucide-react';

import {
  ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { cn } from '@/lib/utils';

// Definición de tipos para la data
interface ConsumableData {
    customerId: number;
    customerName: string;
    deviceId: number;
    serialNumber: string;
    firstRead: string;
    lastRead: string;
    sku: string;
    colour: string;
    percentLeft: number;
    daysLeft: number;
}

type SortKeys = keyof ConsumableData | 'percentCategory';
type SortDirection = 'ascending' | 'descending' | null;

// Clasificación de percentLeft
const getPercentCategory = (percent: number): string => {
    if (percent < 20) return 'ALTO';
    if (percent >= 20 && percent < 60) return 'MEDIO';
    return 'BAJO';
};

const chartConfig = {
    terminan: {
        label: "Tóneres que se terminan",
        color: "hsl(215, 90%, 50%)", // Electric blue
    },
    customers: {
        label: "Cantidad",
        color: "hsl(215, 90%, 50%)", // Electric blue
    },
    count: {
        label: "Cantidad",
    },
    ALTO: {
        label: "Alto",
        color: "hsl(215, 90%, 50%)", // Electric blue
    },
    MEDIO: {
        label: "Medio",
        color: "hsl(0, 0%, 50%)", // Gray
    },
    BAJO: {
        label: "Bajo",
        color: "hsl(0, 0%, 90%)", // Light gray
    },
} satisfies ChartConfig;

export function DashboardView() {
    const [data, setData] = useState<ConsumableData[]>([]);
    const [loading, setLoading] = useState(false);
    const [logs, setLogs] = useState<string[]>([]);
    const [serialFilter, setSerialFilter] = useState('');
    const [skuFilter, setSkuFilter] = useState('');
    const [customerFilter, setCustomerFilter] = useState('');
    const [colourFilter, setColourFilter] = useState('all');
    const [percentCategoryFilter, setPercentCategoryFilter] = useState('all');
    const [timeRange, setTimeRange] = useState("90d");
    const [activeIndex, setActiveIndex] = useState<number | null>(null);
    const [sortConfig, setSortConfig] = useState<{ key: SortKeys; direction: SortDirection } | null>(null);

    
    const fetchDataFromJSON = async (): Promise<ConsumableData[]> => {
        try {
            const response = await fetch('/data/consumables_data.json');
            if (!response.ok) {
                return [];
            }
            const jsonData: ConsumableData[] = await response.json();
            return jsonData;
        } catch (error) {
            console.error("Error fetching initial data:", error);
            return [];
        }
    };
    
    useEffect(() => {
        fetchDataFromJSON().then(jsonData => {
            setData(jsonData);
        });
    }, []);

    const fetchAndStreamData = async () => {
        setLoading(true);
        setLogs([]);
        setData([]);

        const source = new EventSource('/api/generate-data');
        
        source.onmessage = (event) => {
            const parsedData = JSON.parse(event.data);
            if (parsedData.log === "DONE") {
                source.close();
                fetchDataFromJSON().then(jsonData => {
                    setData(jsonData);
                    setLoading(false);
                    setLogs([]);
                });
            } else {
                setLogs(prev => [...prev, parsedData.log]);
            }
        };

        source.onerror = (error) => {
            console.error("EventSource failed:", error);
            setLogs(prev => [...prev, "❌ Error de conexión."]);
            source.close();
            setLoading(false);
        };
    };

    const sortedData = useMemo(() => {
        let sortableItems = [...data];
        
        // Aplicar filtros
        sortableItems = sortableItems.filter(item => {
            const matchesSerial = item.serialNumber.toLowerCase().includes(serialFilter.toLowerCase());
            const matchesSku = item.sku.toLowerCase().includes(skuFilter.toLowerCase());
            const matchesCustomer = customerFilter === '' || item.customerName.toLowerCase().includes(customerFilter.toLowerCase());
            const matchesColour = colourFilter === 'all' || item.colour === colourFilter;
            const matchesPercentCategory = percentCategoryFilter === 'all' || getPercentCategory(item.percentLeft) === percentCategoryFilter;
            return matchesSerial && matchesSku && matchesCustomer && matchesColour && matchesPercentCategory;
        });

        // Aplicar ordenación
        if (sortConfig !== null) {
            sortableItems.sort((a, b) => {
                const aValue = a[sortConfig.key as keyof ConsumableData];
                const bValue = b[sortConfig.key as keyof ConsumableData];

                if (typeof aValue === 'string' && typeof bValue === 'string') {
                    if (aValue < bValue) {
                        return sortConfig.direction === 'ascending' ? -1 : 1;
                    }
                    if (aValue > bValue) {
                        return sortConfig.direction === 'ascending' ? 1 : -1;
                    }
                    return 0;
                } else if (typeof aValue === 'number' && typeof bValue === 'number') {
                    return sortConfig.direction === 'ascending' ? aValue - bValue : bValue - aValue;
                }
                return 0;
            });
        }
        return sortableItems;
    }, [data, serialFilter, skuFilter, customerFilter, colourFilter, percentCategoryFilter, sortConfig]);

    const requestSort = (key: SortKeys) => {
        let direction: SortDirection = 'ascending';
        if (sortConfig && sortConfig.key === key && sortConfig.direction === 'ascending') {
            direction = 'descending';
        } else if (sortConfig && sortConfig.key === key && sortConfig.direction === 'descending') {
            direction = null;
        }

        if (direction === null) {
            setSortConfig(null);
        } else {
            setSortConfig({ key, direction });
        }
    };

    const getSortIndicator = (key: SortKeys) => {
        if (!sortConfig || sortConfig.key !== key) {
            return null;
        }
        return sortConfig.direction === 'ascending' ? '▲' : '▼';
    };
    
    const uniqueColours = useMemo(() => {
        const colours = new Set(data.map(item => item.colour));
        return ['all', ...Array.from(colours).sort()];
    }, [data]);
    
    const uniquePercentCategories = ['all', 'ALTO', 'MEDIO', 'BAJO'];

    const percentCategoriesByCount = useMemo(() => {
        const counts = sortedData.reduce((acc, item) => {
            const category = getPercentCategory(item.percentLeft);
            acc[category] = (acc[category] || 0) + 1;
            return acc;
        }, {} as Record<string, number>);
        
        const colors = { 'ALTO': 'hsl(215, 90%, 50%)', 'MEDIO': 'hsl(0, 0%, 50%)', 'BAJO': 'hsl(0, 0%, 90%)' };

        return Object.entries(counts).map(([name, value]) => ({ name, value, fill: colors[name as 'ALTO' | 'MEDIO' | 'BAJO'] }));
    }, [sortedData]);
    
    const top5Customers = useMemo(() => {
        const counts = sortedData.reduce((acc, item) => {
            acc[item.customerName] = (acc[item.customerName] || 0) + 1;
            return acc;
        }, {} as Record<string, number>);
        return Object.entries(counts)
                     .map(([name, value]) => ({ name, value }))
                     .sort((a, b) => b.value - a.value)
                     .slice(0, 5);
    }, [sortedData]);

    const totalTonerCount = useMemo(() => {
        return sortedData.length;
    }, [sortedData]);

    const totalCustomers = useMemo(() => {
        const customerIds = new Set(data.map(item => item.customerId));
        return customerIds.size;
    }, [data]);

    const totalDevices = useMemo(() => {
        const deviceIds = new Set(data.map(item => item.deviceId));
        return deviceIds.size;
    }, [data]);

    const highPercentDevices = useMemo(() => {
        const highDevices = new Set(data.filter(item => getPercentCategory(item.percentLeft) === 'ALTO').map(item => item.deviceId));
        return highDevices.size;
    }, [data]);

    const zeroPercentToners = useMemo(() => {
        return data.filter(item => item.percentLeft === 0).length;
    }, [data]);
    
    const endDateData = useMemo(() => {
        const counts = new Map<string, number>();
        const deviceIdsWithDates = new Set<string>();
    
        const uniqueDevicesData = Array.from(new Map(data.map(item => [item.serialNumber, item])).values());
        
        uniqueDevicesData.forEach(item => {
            if (item.daysLeft >= 0) {
                const lastReadDate = new Date(item.lastRead);
                const endDate = new Date(lastReadDate);
                endDate.setDate(endDate.getDate() + item.daysLeft);
                
                const formattedDate = endDate.toISOString().split('T')[0];
                
                if (!deviceIdsWithDates.has(`${item.serialNumber}-${formattedDate}`)) {
                    counts.set(formattedDate, (counts.get(formattedDate) || 0) + 1);
                    deviceIdsWithDates.add(`${item.serialNumber}-${formattedDate}`);
                }
            }
        });
        
        const sortedData = Array.from(counts.entries())
            .map(([date, count]) => ({ date, terminan: count }))
            .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    
        return sortedData;
    }, [data]);
    

    const filteredEndDateData = useMemo(() => {
        const now = new Date();
        let daysToFilter = 90;

        if (timeRange === "30d") {
            daysToFilter = 30;
        } else if (timeRange === "7d") {
            daysToFilter = 7;
        }

        const filterDate = new Date(now);
        filterDate.setDate(now.getDate() - daysToFilter);

        return endDateData.filter(item => new Date(item.date) >= now && new Date(item.date) <= new Date(now.getTime() + daysToFilter * 24 * 60 * 60 * 1000));
    }, [endDateData, timeRange]);

    const totalEndingToners = useMemo(() => {
      return filteredEndDateData.reduce((sum, item) => sum + item.terminan, 0);
    }, [filteredEndDateData]);
    
    
    const onPieEnter = (_: unknown, index: number) => {
        setActiveIndex(index);
    };

    const onPieLeave = () => {
        setActiveIndex(null);
    };

    const renderActiveShape = (props: PieSectorDataItem) => {
        const { cx, cy, innerRadius, outerRadius, startAngle, endAngle, fill } = props;
        return (
            <g>
                <Sector
                    cx={cx}
                    cy={cy}
                    innerRadius={innerRadius}
                    outerRadius={outerRadius}
                    startAngle={startAngle}
                    endAngle={endAngle}
                    fill={fill}
                />
            </g>
        );
    };

    const handleExportCSV = () => {
        if (sortedData.length === 0) {
            alert("No hay datos para exportar.");
            return;
        }

        const headers = ["ID Cliente", "Nombre Cliente", "ID Dispositivo", "Serial Number", "Fecha Primera Lectura", "Fecha Última Lectura", "SKU", "Color", "Porcentaje Restante", "Días Restantes"];
        const rows = sortedData.map(item => [
            item.customerId,
            item.customerName,
            item.deviceId,
            item.serialNumber,
            item.firstRead,
            item.lastRead,
            item.sku,
            item.colour,
            item.percentLeft,
            item.daysLeft
        ]);

        const csvContent = [
            headers.join(","),
            ...rows.map(row => row.join(","))
        ].join("\n");

        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement("a");
        const url = URL.createObjectURL(blob);
        link.setAttribute("href", url);
        link.setAttribute("download", "consumibles_filtrados.csv");
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };
    
    return (
        <div className="container mx-auto py-10">
            <div className="flex flex-col items-center justify-center mb-6">
                {/* Logo Placeholder */}
                <div className="mb-4">
                    <img src="/images/logo.png" alt="Logo" className="h-12 w-auto" />
                </div>
                <div className="flex justify-between items-center w-full">
                    <h1 className="text-3xl font-bold">Suministros - SDS</h1>
                    <Button onClick={fetchAndStreamData} disabled={loading}>
                        {loading ? "Generando..." : "Generar y Actualizar Datos"}
                    </Button>
                </div>
            </div>

            {loading && (
                <Card className="p-4 mb-6">
                    <p className="font-semibold mb-2">Estado de la Generación:</p>
                    <div className="bg-gray-100 dark:bg-gray-800 p-3 rounded-md overflow-y-auto h-48 text-sm">
                        {logs.map((log, index) => (
                            <p key={index} className="text-gray-700 dark:text-gray-300 break-words whitespace-pre-wrap">
                                {log}
                            </p>
                        ))}
                    </div>
                </Card>
            )}

            {!loading && (
                <>
                    <div className="grid grid-cols-1 md:grid-cols-5 gap-6 mb-6">
                        <Card>
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-sm font-medium">Total de Clientes</CardTitle>
                            </CardHeader>
                            <CardContent>
                                <div className="text-2xl font-bold">{totalCustomers}</div>
                            </CardContent>
                        </Card>
                        <Card>
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-sm font-medium">Total de Impresoras</CardTitle>
                            </CardHeader>
                            <CardContent>
                                <div className="text-2xl font-bold">{totalDevices}</div>
                            </CardContent>
                        </Card>
                        <Card>
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-sm font-medium">Impresoras Proximas a Agotarse</CardTitle>
                            </CardHeader>
                            <CardContent>
                                <div className="text-2xl font-bold">{highPercentDevices}</div>
                            </CardContent>
                        </Card>
                         <Card>
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-sm font-medium">Toner al 0%</CardTitle>
                            </CardHeader>
                            <CardContent>
                                <div className="text-2xl font-bold">{zeroPercentToners}</div>
                            </CardContent>
                        </Card>
                         <Card>
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-sm font-medium">Total de Toner</CardTitle>
                            </CardHeader>
                            <CardContent>
                                <div className="text-2xl font-bold">{totalTonerCount}</div>
                            </CardContent>
                        </Card>
                    </div>
                    
                    <Card className="p-6 mb-6">
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle>Fechas Estimadas de Agotamiento</CardTitle>
                            <Select onValueChange={setTimeRange} value={timeRange}>
                                <SelectTrigger className="w-[180px]">
                                    <SelectValue placeholder="Rango de tiempo" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="7d">Última semana</SelectItem>
                                    <SelectItem value="30d">Último mes</SelectItem>
                                    <SelectItem value="90d">Últimos 3 meses</SelectItem>
                                </SelectContent>
                            </Select>
                        </CardHeader>
                        <CardContent>
                          <Card className="p-4 mb-4">
                              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                  <CardTitle className="text-sm font-medium">Toner que se terminan</CardTitle>
                              </CardHeader>
                              <CardContent>
                                  <div className="text-2xl font-bold">{totalEndingToners}</div>
                              </CardContent>
                          </Card>
                          <ChartContainer
                                config={chartConfig}
                                className="aspect-auto h-[250px] w-full"
                          >
                                <AreaChart data={filteredEndDateData}>
                                    <defs>
                                        <linearGradient id="fillTerminan" x1="0" y1="0" x2="0" y2="1">
                                            <stop
                                                offset="5%"
                                                stopColor="hsl(215, 90%, 50%)" // Electric blue
                                                stopOpacity={0.8}
                                            />
                                            <stop
                                                offset="95%"
                                                stopColor="hsl(215, 90%, 50%)" // Electric blue
                                                stopOpacity={0.1}
                                            />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid vertical={false} />
                                    <XAxis
                                        dataKey="date"
                                        tickLine={false}
                                        axisLine={false}
                                        tickMargin={8}
                                        minTickGap={32}
                                        tickFormatter={(value) => {
                                            const date = new Date(value);
                                            return date.toLocaleDateString("es-ES", {
                                                month: "short",
                                                day: "numeric",
                                            });
                                        }}
                                    />
                                    <ChartTooltip
                                        cursor={false}
                                        content={
                                            <ChartTooltipContent
                                                labelFormatter={(value) => {
                                                    return new Date(value).toLocaleDateString("es-ES", {
                                                        month: "long",
                                                        day: "numeric",
                                                        year: "numeric",
                                                    });
                                                }}
                                                indicator="dot"
                                            />
                                        }
                                    />
                                    <Area
                                        dataKey="terminan"
                                        type="natural"
                                        fill="url(#fillTerminan)"
                                        stroke="hsl(215, 90%, 50%)" // Electric blue
                                        stackId="a"
                                    />
                                </AreaChart>
                            </ChartContainer>
                        </CardContent>
                    </Card>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                        <Card className="flex flex-col">
                            <CardHeader className="items-center pb-0">
                                <CardTitle>Distribución de Toner</CardTitle>
                                <CardDescription>
                                    Distribución de tóners por porcentaje restante
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="flex-1 pb-0">
                                <ChartContainer
                                    config={chartConfig}
                                    className="mx-auto aspect-square max-h-[250px]"
                                >
                                    <PieChart>
                                        <ChartTooltip
                                            cursor={false}
                                            content={<ChartTooltipContent nameKey="name" hideLabel />}
                                        />
                                        <Pie
                                            data={percentCategoriesByCount}
                                            dataKey="value"
                                            nameKey="name"
                                            innerRadius={60}
                                            strokeWidth={5}
                                            activeIndex={activeIndex as number}
                                            activeShape={renderActiveShape}
                                            onMouseEnter={onPieEnter}
                                            onMouseLeave={onPieLeave}
                                        >
                                            {percentCategoriesByCount.map((entry, index) => (
                                                <Cell key={`cell-${index}`} fill={entry.fill} />
                                            ))}
                                        </Pie>
                                    </PieChart>
                                </ChartContainer>
                            </CardContent>
                            <CardFooter className="flex-col gap-2 text-sm">
                                <div className="flex items-center gap-2 leading-none font-medium">
                                    Suministros
                                </div>
                            </CardFooter>
                        </Card>

                        <Card>
                            <CardHeader>
                                <CardTitle>Top 5 Clientes con Más Toner</CardTitle>
                                <CardDescription>
                                    Distribución de suministros por los principales clientes
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                <ChartContainer config={chartConfig} className="aspect-auto h-[250px] w-full">
                                    <BarChart
                                        accessibilityLayer
                                        data={top5Customers}
                                        layout="vertical"
                                        margin={{
                                            top: 10,
                                            right: 10,
                                            left: 10,
                                            bottom: 10,
                                        }}
                                    >
                                        <YAxis
                                            dataKey="name"
                                            type="category"
                                            hide
                                            axisLine={false}
                                            tickLine={false}
                                        />
                                        <XAxis dataKey="value" type="number" hide />
                                        <ChartTooltip
                                            cursor={false}
                                            content={<ChartTooltipContent nameKey="name" />}
                                        />
                                        <Bar dataKey="value" name="Cantidad de Tóneres" fill="hsl(215, 90%, 50%)" radius={5}>
                                            <LabelList dataKey="value" position="right" offset={8} className="fill-[--color-label]" />
                                        </Bar>
                                    </BarChart>
                                </ChartContainer>
                            </CardContent>
                            <CardFooter className="flex-col items-start gap-2 text-sm">
                                <div className="flex gap-2 leading-none font-medium">
                                    Cantidad de suministros
                                </div>
                            </CardFooter>
                        </Card>
                    </div>

                    <Card className="p-6 mb-6">
                        <CardHeader>
                            <CardTitle>Filtros</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                                <div>
                                    <h3 className="text-md font-semibold mb-2">Buscar por Cliente</h3>
                                    <Input
                                        placeholder="Nombre del cliente..."
                                        value={customerFilter}
                                        onChange={(e) => setCustomerFilter(e.target.value)}
                                    />
                                </div>
                                <div>
                                    <h3 className="text-md font-semibold mb-2">Color</h3>
                                    <Select onValueChange={setColourFilter} value={colourFilter}>
                                        <SelectTrigger>
                                            <SelectValue placeholder="Seleccionar color" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {uniqueColours.map(colour => (
                                                <SelectItem key={colour} value={colour}>
                                                    {colour === 'all' ? 'Todos los colores' : colour}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div>
                                    <h3 className="text-md font-semibold mb-2">Criticidad de Toner</h3>
                                    <Select onValueChange={setPercentCategoryFilter} value={percentCategoryFilter}>
                                        <SelectTrigger>
                                            <SelectValue placeholder="Seleccionar categoría" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {uniquePercentCategories.map(category => (
                                                <SelectItem key={category} value={category}>
                                                    {category === 'all' ? 'Todas las categorías' : category}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div>
                                    <h3 className="text-md font-semibold mb-2">Buscar por Modelo de Toner</h3>
                                    <Input
                                        placeholder="Modelo de tóner..."
                                        value={skuFilter}
                                        onChange={(e) => setSkuFilter(e.target.value)}
                                    />
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between">
                            <CardTitle>Detalle de Toner</CardTitle>
                            <Button onClick={handleExportCSV} variant="outline" className="text-sm">
                                <Download className="mr-2 h-4 w-4" /> Exportar CSV
                            </Button>
                        </CardHeader>
                        <CardContent>
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead
                                            className="cursor-pointer select-none"
                                            onClick={() => requestSort('serialNumber')}
                                        >
                                            Serie {getSortIndicator('serialNumber')}
                                        </TableHead>
                                        <TableHead
                                            className="cursor-pointer select-none"
                                            onClick={() => requestSort('sku')}
                                        >
                                            Modelo de Toner {getSortIndicator('sku')}
                                        </TableHead>
                                        <TableHead
                                            className="cursor-pointer select-none"
                                            onClick={() => requestSort('colour')}
                                        >
                                            Color {getSortIndicator('colour')}
                                        </TableHead>
                                        <TableHead
                                            className="cursor-pointer select-none"
                                            onClick={() => requestSort('percentLeft')}
                                        >
                                            Porcentaje Restante {getSortIndicator('percentLeft')}
                                        </TableHead>
                                        <TableHead
                                            className="cursor-pointer select-none"
                                            onClick={() => requestSort('daysLeft')}
                                        >
                                            Dias Restantes {getSortIndicator('daysLeft')}
                                        </TableHead>
                                        <TableHead
                                            className="cursor-pointer select-none"
                                            onClick={() => requestSort('lastRead')}
                                        >
                                            Fecha de Lectura {getSortIndicator('lastRead')}
                                        </TableHead>
                                        <TableHead
                                            className="cursor-pointer select-none"
                                            onClick={() => requestSort('customerName')}
                                        >
                                            Cliente {getSortIndicator('customerName')}
                                        </TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {sortedData.length > 0 ? (
                                        sortedData.map((item, index) => (
                                            <TableRow key={index}>
                                                <TableCell>{item.serialNumber}</TableCell>
                                                <TableCell>{item.sku}</TableCell>
                                                <TableCell>{item.colour}</TableCell>
                                                <TableCell>{item.percentLeft}%</TableCell>
                                                <TableCell>{item.daysLeft}</TableCell>
                                                <TableCell>{item.lastRead}</TableCell>
                                                <TableCell>{item.customerName}</TableCell>
                                            </TableRow>
                                        ))
                                    ) : (
                                        <TableRow>
                                            <TableCell colSpan={7} className="text-center">
                                                No se encontraron datos de consumibles para mostrar con los filtros aplicados.
                                            </TableCell>
                                        </TableRow>
                                    )}
                                </TableBody>
                            </Table>
                        </CardContent>
                    </Card>
                </>
            )}
        </div>
    );
}