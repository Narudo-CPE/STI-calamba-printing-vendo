import * as pdfjs from 'pdfjs-dist';

// Define the workerSrc
pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

export async function analyzeImageDensity(file: File): Promise<number> {
    return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = async (e) => {
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');
                const ctx = canvas.getContext('2d');
                if (!ctx) {
                    resolve(0.5);
                    return;
                }

                canvas.width = img.width;
                canvas.height = img.height;
                ctx.drawImage(img, 0, 0);

                const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                const data = imageData.data;
                let nonWhitePixels = 0;

                for (let i = 0; i < data.length; i += 4) {
                    const r = data[i];
                    const g = data[i + 1];
                    const b = data[i + 2];
                    // If not white-ish
                    if (r < 250 || g < 250 || b < 250) {
                        nonWhitePixels++;
                    }
                }

                resolve(nonWhitePixels / (canvas.width * canvas.height));
            };
            img.src = e.target?.result as string;
        };
        reader.readAsDataURL(file);
    });
}

export interface PdfAnalysisResult {
    densities: number[];
    previews: string[];
}

export async function analyzePdfDensity(file: File): Promise<PdfAnalysisResult> {
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjs.getDocument({ data: arrayBuffer }).promise;
    const densities: number[] = [];
    const previews: string[] = [];

    for (let i = 1; i <= pdf.numPages; i++) {
        try {
            const page = await pdf.getPage(i);
            const viewport = page.getViewport({ scale: 1.5 }); // Reduced scale slightly for memory
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d', { willReadFrequently: true });
            if (!ctx) {
                densities.push(0.05); // Default low density
                previews.push(''); 
                continue;
            }

            canvas.width = viewport.width;
            canvas.height = viewport.height;
            await page.render({ canvasContext: ctx, viewport: viewport, canvas: canvas }).promise;

            // Capture data URL
            previews.push(canvas.toDataURL('image/jpeg', 0.7));

            const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const data = imageData.data;
            let nonWhitePixels = 0;

            for (let j = 0; j < data.length; j += 4) {
                if (data[j] < 250 || data[j + 1] < 250 || data[j + 2] < 250) {
                    nonWhitePixels++;
                }
            }
            densities.push(nonWhitePixels / (canvas.width * canvas.height));
        } catch (pageErr) {
            console.error(`Page ${i} failed:`, pageErr);
            densities.push(0.05);
            previews.push('');
        }
    }

    return { densities, previews };
}
