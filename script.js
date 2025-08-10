import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile } from '@ffmpeg/util';

const dropZone = document.getElementById('drop-zone');
const fileInput = document.getElementById('file-input');
const fileLabel = document.getElementById('file-label');
const fileInfo = document.getElementById('file-info');
const fileNameSpan = document.getElementById('file-name');
const fileTypeInfoSpan = document.getElementById('file-type-info');
const outputFormatSelect = document.getElementById('output-format');
const convertBtn = document.getElementById('convert-btn');
const progressArea = document.getElementById('progress-area');
const statusMessage = document.getElementById('status-message');
const progressBar = document.getElementById('progress-bar');
const outputArea = document.getElementById('output-area');
const downloadLink = document.getElementById('download-link');
const resetBtn = document.getElementById('reset-btn');

let inputFile = null;
let ffmpeg = null;

const conversionMap = {
    image: [
        { format: 'jpeg', label: 'JPEG' },
        { format: 'png', label: 'PNG' },
        { format: 'webp', label: 'WEBP' },
        { format: 'bmp', label: 'BMP' },
    ],
    video: [
        { format: 'mp3', label: 'MP3 (Audio Only)' },
        { format: 'gif', label: 'GIF (Animated)' },
        { format: 'mp4', label: 'MP4 Video' },
        { format: 'webm', label: 'WEBM Video' },
        { format: 'avi', label: 'AVI Video' },
    ],
    audio: [
        { format: 'mp3', label: 'MP3 Audio' },
        { format: 'wav', label: 'WAV Audio' },
        { format: 'ogg', label: 'OGG Audio' },
    ],
};

// --- UI Event Listeners ---

dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropZone.classList.add('dragover');
});

dropZone.addEventListener('dragleave', (e) => {
    e.preventDefault();
    dropZone.classList.remove('dragover');
});

dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('dragover');
    const files = e.dataTransfer.files;
    if (files.length > 0) {
        handleFileSelect(files[0]);
    }
});

fileInput.addEventListener('change', (e) => {
    if (e.target.files.length > 0) {
        handleFileSelect(e.target.files[0]);
    }
});

convertBtn.addEventListener('click', () => {
    if (inputFile) {
        startConversion();
    }
});

resetBtn.addEventListener('click', resetUI);

// --- Core Functions ---

function handleFileSelect(file) {
    inputFile = file;
    fileNameSpan.textContent = file.name;
    const fileType = getFileType(file.type);

    if (fileType !== 'unknown') {
        fileTypeInfoSpan.textContent = fileType.charAt(0).toUpperCase() + fileType.slice(1);
        fileTypeInfoSpan.style.display = 'inline-block';
    } else {
        fileTypeInfoSpan.textContent = 'Unknown Type';
        fileTypeInfoSpan.style.display = 'inline-block';
    }

    populateOutputFormats(fileType, file.name.split('.').pop());

    dropZone.classList.add('hidden');
    fileInfo.classList.remove('hidden');
    outputArea.classList.add('hidden');
    progressArea.classList.add('hidden');
}

function getFileType(mimeType) {
    if (mimeType.startsWith('image/')) return 'image';
    if (mimeType.startsWith('video/')) return 'video';
    if (mimeType.startsWith('audio/')) return 'audio';
    return 'unknown';
}

function populateOutputFormats(fileType, originalExtension) {
    outputFormatSelect.innerHTML = '';
    if (fileType === 'unknown' || !conversionMap[fileType]) {
        const option = document.createElement('option');
        option.textContent = 'No conversions available';
        outputFormatSelect.appendChild(option);
        convertBtn.disabled = true;
        return;
    }

    const formats = conversionMap[fileType];
    formats.forEach(formatInfo => {
        // Don't offer to convert to the same format
        if (formatInfo.format.toLowerCase() !== originalExtension.toLowerCase()) {
            const option = document.createElement('option');
            option.value = formatInfo.format;
            option.textContent = formatInfo.label;
            outputFormatSelect.appendChild(option);
        }
    });

    convertBtn.disabled = outputFormatSelect.options.length === 0;
    if(convertBtn.disabled) {
         const option = document.createElement('option');
        option.textContent = 'No other formats available';
        outputFormatSelect.appendChild(option);
    }
}

async function startConversion() {
    fileInfo.classList.add('hidden');
    progressArea.classList.remove('hidden');
    statusMessage.textContent = 'Starting conversion...';
    progressBar.value = 0;

    const outputFormat = outputFormatSelect.value;
    const fileType = getFileType(inputFile.type);

    try {
        if (fileType === 'image') {
            await convertImage(outputFormat);
        } else {
            await convertWithFFmpeg(outputFormat);
        }
    } catch (error) {
        console.error('Conversion failed:', error);
        statusMessage.textContent = `An error occurred: ${error.message}. Please try again.`;
        progressBar.classList.add('hidden');
        setTimeout(resetUI, 5000);
    }
}

function resetUI() {
    inputFile = null;
    fileInput.value = ''; // Reset file input
    dropZone.classList.remove('hidden');
    fileInfo.classList.add('hidden');
    progressArea.classList.add('hidden');
    outputArea.classList.add('hidden');
    dropZone.classList.remove('dragover');
    convertBtn.disabled = false;
    progressBar.classList.remove('hidden');
    fileTypeInfoSpan.style.display = 'none';
}

// --- Conversion Logic ---

async function loadFFmpeg() {
    if (ffmpeg) return ffmpeg;

    ffmpeg = new FFmpeg();
    ffmpeg.on('log', ({ message }) => {
        // You can uncomment the line below for detailed ffmpeg logs
        // console.log(message);
    });
    ffmpeg.on('progress', ({ progress }) => {
        progressBar.value = Math.max(progressBar.value, progress * 100); // Prevent progress from going backwards
        statusMessage.textContent = `Converting... ${Math.round(progress * 100)}%`;
    });

    statusMessage.textContent = 'Initializing converter (this may take a moment)...';
    progressBar.value = 0;
    await ffmpeg.load({
        coreURL: 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/esm/ffmpeg-core.js'
    });
    return ffmpeg;
}

async function convertWithFFmpeg(outputFormat) {
    const ffmpegInstance = await loadFFmpeg();
    const inputFileName = inputFile.name;
    const outputFileName = `${inputFileName.split('.').slice(0, -1).join('.')}.${outputFormat}`;

    statusMessage.textContent = 'Preparing file...';
    await ffmpegInstance.writeFile(inputFileName, await fetchFile(inputFile));

    statusMessage.textContent = 'Running conversion...';
    progressBar.value = 0;

    const command = ['-i', inputFileName, outputFileName];
    await ffmpegInstance.exec(command);
    
    statusMessage.textContent = 'Finishing up...';
    const data = await ffmpegInstance.readFile(outputFileName);

    const blob = new Blob([data.buffer], { type: getMimeTypeFromExtension(outputFormat) });
    const url = URL.createObjectURL(blob);

    showDownloadLink(url, outputFileName);
    
    // Cleanup ffmpeg memory
    await ffmpegInstance.deleteFile(inputFileName);
    await ffmpegInstance.deleteFile(outputFileName);
}

async function convertImage(outputFormat) {
    statusMessage.textContent = 'Processing image...';
    progressBar.value = 50;

    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');
                canvas.width = img.width;
                canvas.height = img.height;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0);

                const mimeType = `image/${outputFormat}`;
                canvas.toBlob((blob) => {
                    if(!blob) {
                        return reject(new Error(`Could not create blob for format: ${outputFormat}`));
                    }
                    const url = URL.createObjectURL(blob);
                    const outputFileName = `${inputFile.name.split('.').slice(0, -1).join('.')}.${outputFormat}`;
                    showDownloadLink(url, outputFileName);
                    resolve();
                }, mimeType, 0.9); // 0.9 quality for jpeg/webp
            };
            img.onerror = () => reject(new Error('Could not load image.'));
            img.src = e.target.result;
        };
        reader.onerror = () => reject(new Error('Could not read file.'));
        reader.readAsDataURL(inputFile);
    });
}

function showDownloadLink(url, fileName) {
    progressArea.classList.add('hidden');
    outputArea.classList.remove('hidden');
    downloadLink.href = url;
    downloadLink.download = fileName;
}

function getMimeTypeFromExtension(ext) {
    const mimeMap = {
        mp3: 'audio/mpeg',
        gif: 'image/gif',
        mp4: 'video/mp4',
        webm: 'video/webm',
        avi: 'video/x-msvideo',
        wav: 'audio/wav',
        ogg: 'audio/ogg',
    };
    return mimeMap[ext] || 'application/octet-stream';
}