import { NextResponse } from 'next/server';
import { generateConsumablesData } from "@/scripts/generate_data";

export async function GET() {
    // Configuración para Server-Sent Events (SSE)
    const encoder = new TextEncoder();
    const readableStream = new ReadableStream({
        async start(controller) {
            const onLog = (message) => {
                const data = `data: ${JSON.stringify({ log: message })}\n\n`;
                controller.enqueue(encoder.encode(data));
            };

            await generateConsumablesData(onLog);

            // Enviar un mensaje final cuando el proceso termine
            const finalData = `data: ${JSON.stringify({ log: "DONE" })}\n\n`;
            controller.enqueue(encoder.encode(finalData));
            controller.close();
        },
    });

    return new NextResponse(readableStream, {
        headers: {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache, no-transform',
            'Connection': 'keep-alive',
        },
    });
}