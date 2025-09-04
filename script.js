// Get all our HTML elements
const videoElement = document.getElementById('inputVideo');
const canvasElement = document.getElementById('outputCanvas');
const canvasCtx = canvasElement.getContext('2d');
const shotCountElement = document.getElementById('shotCount');
const makeCountElement = document.getElementById('makeCount');
const jumpHeightElement = document.getElementById('jumpHeight');
const markMakeButton = document.getElementById('markMakeBtn');

// Variables to store our results
let shotAttempts = 0;
let shotMakes = 0;
let jumpHeights = [];
let lastHipY = null;
let isJumping = false;

// 1. Initialize the MediaPipe Pose model
const pose = new Pose({
    locateFile: (file) => {
        return `https://cdn.jsdelivr.net/npm/@mediapipe/pose/${file}`;
    }
});

pose.setOptions({
    modelComplexity: 1,
    smoothLandmarks: true,
    enableSegmentation: false,
    minDetectionConfidence: 0.5,
    minTrackingConfidence: 0.5
});

// 2. This function runs every time the AI has a new result
pose.onResults(onPoseResults);

// 3. Function to handle the pose results
function onPoseResults(results) {
    canvasCtx.save();
    canvasCtx.clearRect(0, 0, canvasElement.width, canvasElement.height);
    
    // Draw the pose landmarks on the canvas
    if (results.poseLandmarks) {
        drawConnectors(canvasCtx, results.poseLandmarks, POSE_CONNECTIONS, { color: '#00FF00', lineWidth: 4 });
        drawLandmarks(canvasCtx, results.poseLandmarks, { color: '#FF0000', lineWidth: 2, radius: 3 });

        // --- CORE AI LOGIC ---
        // Get the Y coordinate of the left hip (landmark 23)
        const leftHip = results.poseLandmarks[23];
        if (leftHip) {
            analyzeMovement(leftHip.y);
        }
    }
    canvasCtx.restore();
}

// 4. Function to analyze movement for jumps and shots
function analyzeMovement(currentHipY) {
    // Detect a JUMP (hip moves up rapidly)
    if (lastHipY !== null) {
        // If hip moves up significantly, we're jumping
        if (currentHipY < lastHipY - 0.02 && !isJumping) { 
            isJumping = true;
            jumpHeights.push((lastHipY - currentHipY) * 100); // Simple proxy for jump height
            console.log("Jump detected!");
        }
        // If hip moves back down, jump is over
        if (currentHipY > lastHipY + 0.01 && isJumping) { 
            isJumping = false;
            // A jump often coincides with a shot attempt
            shotAttempts++;
            shotCountElement.textContent = `Shot Attempts: ${shotAttempts}`;
            console.log("Shot attempt logged!");
        }
    }
    lastHipY = currentHipY;
}

// 5. Handle the video upload
const videoInput = document.getElementById('videoInput');
videoInput.addEventListener('change', (e) => {
    // Reset counters for a new video
    shotAttempts = 0;
    shotMakes = 0;
    jumpHeights = [];
    lastHipY = null;
    shotCountElement.textContent = `Shot Attempts: 0`;
    makeCountElement.textContent = `Shot Makes: 0`;
    jumpHeightElement.textContent = `Average Jump Height: - inches`;
    markMakeButton.style.display = 'block';

    const file = e.target.files[0];
    if (file) {
        videoElement.style.display = 'block';
        videoElement.src = URL.createObjectURL(file);
    }

    videoElement.onloadeddata = () => {
        // Resize canvas to match video dimensions
        canvasElement.width = videoElement.videoWidth;
        canvasElement.height = videoElement.videoHeight;

        // Start processing the video with the AI!
        pose.send({ image: videoElement });
    };
});

// 6. Process each frame of the video
videoElement.addEventListener('play', () => {
    let lastTime = -1;
    function processFrame() {
        if (videoElement.currentTime !== lastTime) {
            lastTime = videoElement.currentTime;
            pose.send({ image: videoElement });
        }
        if (!videoElement.paused && !videoElement.ended) {
            requestAnimationFrame(processFrame);
        }
    }
    requestAnimationFrame(processFrame);
});

// 7. Simple button to let the user mark a shot as a make (for the demo)
markMakeButton.addEventListener('click', () => {
    shotMakes++;
    makeCountElement.textContent = `Shot Makes: ${shotMakes}`;
    // Calculate average jump height when done
    if (jumpHeights.length > 0) {
        const avgJump = (jumpHeights.reduce((a, b) => a + b, 0) / jumpHeights.length).toFixed(1);
        jumpHeightElement.textContent = `Average Jump Height: ${avgJump} (arbitrary units)`; // Note: Not real inches yet
    }
});