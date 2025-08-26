import axios from "axios";
import fs from "fs";
import path from "path";

// --- Configuración (Token fijo y URL de la API) ---
const token = 'eyJhbGciOiJIUzM4NCJ9.eyJzdWIiOiJhYjQxNDE1M2FiYmU0MWFkODljODI0YTkyZjE4NjJiZCIsImV4cCI6MTc1NjI2MTUyMX0.NSlBuo8FfTlmoNPQZIfEIjIKW0N9XfK_hmNKmWKjeFNCzgxyo8mS0nGdMAXI-WR8'; // Coloca tu token directamente
const customersUrl = "https://hp-sds-latam.insightportal.net/PortalAPI/api/customers";
const outputPath = path.resolve(process.cwd(), "data/consumables_data.json");

// --- Funciones auxiliares ---
function formatDate(dateString) {
    return dateString ? dateString.split("T")[0] : "";
}

function isValidDate(lastRead) {
    if (!lastRead) return false;
    const readDate = new Date(lastRead);
    const now = new Date();
    const offsetServer = now.getTimezoneOffset();
    const offsetGMTMinus2 = -120;
    const diffMinutes = offsetGMTMinus2 - offsetServer;
    const nowGMTMinus2 = new Date(now.getTime() + diffMinutes * 60 * 1000);
    const diffTime = nowGMTMinus2 - readDate;
    const diffDays = diffTime / (1000 * 60 * 60 * 24);
    return diffDays <= 1;
}

/**
 * Función principal para generar los datos de consumibles.
 * @param {function} onLog Callback para enviar mensajes de log.
 */
export async function generateConsumablesData(onLog) {
    try {
        onLog("Iniciando la generación de datos...");
        const finalData = [];

        // --- Paso 1: Obtener todos los clientes activos ---
        onLog("Obteniendo la lista de clientes activos...");
        const customersResponse = await axios.get(customersUrl, {
            headers: { Authorization: `Bearer ${token}` },
        });

        const activeCustomers = customersResponse.data.filter(
            (customer) => customer.status === "ACTIVE"
        );

        if (activeCustomers.length === 0) {
            onLog('No se encontraron clientes con estado "ACTIVE".');
            fs.writeFileSync(outputPath, JSON.stringify([]));
            return;
        }
        onLog(`Clientes activos encontrados: ${activeCustomers.length}`);

        // --- Paso 2: Iterar sobre cada cliente ---
        for (const customer of activeCustomers) {
            onLog(`\nConsultando consumibles para el customerId: ${customer.customerId} (${customer.name})...`);
            const consumablesUrl = `https://hp-sds-latam.insightportal.net/PortalAPI/api/devices/consumables?customerId=${customer.customerId}`;

            try {
                const consumablesResponse = await axios.get(consumablesUrl, {
                    headers: { Authorization: `Bearer ${token}` },
                });
                const devicesConsumables = consumablesResponse.data;

                for (const device of devicesConsumables) {
                    const { deviceId, consumables } = device;
                    for (const consumable of consumables) {
                        const isToner = consumable.type === "TONER";
                        const isRecentRead = isValidDate(consumable.lastRead);
                        if (isToner && isRecentRead) {
                            const deviceUrl = `https://hp-sds-latam.insightportal.net/PortalAPI/api/devices/${deviceId}`;
                            let serialNumber = "N/A";

                            try {
                                const deviceResponse = await axios.get(deviceUrl, {
                                    headers: { Authorization: `Bearer ${token}` },
                                });
                                serialNumber = deviceResponse.data.serialNumber || "N/A";
                            } catch (err) {
                                onLog(`> Error al obtener el deviceId ${deviceId}: ${err.response?.data || err.message}`);
                            }

                            finalData.push({
                                customerId: customer.customerId,
                                customerName: customer.name,
                                deviceId: deviceId,
                                serialNumber: serialNumber,
                                firstRead: formatDate(consumable.firstRead),
                                lastRead: formatDate(consumable.lastRead),
                                sku: consumable.sku,
                                colour: consumable.colour || "N/A",
                                percentLeft: consumable.percentLeft,
                                daysLeft: consumable.daysLeft,
                            });
                            onLog(`> Dispositivo ${serialNumber} (${consumable.sku} - ${consumable.colour}) agregado.`);
                        }
                    }
                }
            } catch (error) {
                onLog(`> Error al obtener consumibles para el customerId ${customer.customerId}: ${error.response?.data || error.message}`);
            }
        }

        // --- Paso 4: Exportar a JSON ---
        if (finalData.length > 0) {
            fs.writeFileSync(outputPath, JSON.stringify(finalData, null, 2));
            onLog('\n✅ ¡Datos exportados exitosamente!');
        } else {
            onLog("\nNo se encontraron consumibles válidos para exportar.");
            fs.writeFileSync(outputPath, JSON.stringify([]));
        }

    } catch (error) {
        onLog(`Error general al ejecutar el script: ${error.message}`);
    }
}