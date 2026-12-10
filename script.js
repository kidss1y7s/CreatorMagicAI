/* =====================================================
   CREATORMAGIC AI
   SCRIPT.JS VERSION 6.0
   SHORT OUTPUT EDITION
===================================================== */

const CM_CONFIG = {
    apiURL: "https://creatormagic-ai.kidss1y7s.workers.dev",
    version: "6.1-account-payment",
    requestTimeout: 120000,
    maxSourceLength: 18000
};

window.currentImagePrompt = "";
window.currentVideoPrompt = "";
window.currentReel = "";
window.currentStory = "";
window.currentSourceStoryboard = "";

window.CREATOR_MAGIC_VERSION = CM_CONFIG.version;


/* =====================================================
   1. SHORT OUTPUT INSTRUCTIONS
===================================================== */

const SHORT_RULES = `
IMPORTANT OUTPUT RULES:
Create concise, professional, high-quality content.
Follow the user's requirements exactly.
Avoid unnecessary introductions and explanations.
Do not repeat the user's instructions.
Do not include reasoning or internal analysis.
Do not include JSON, API metadata or technical details.
Return only the requested final content.
Use clear formatting and avoid repetition.
`;


/* =====================================================
   2. RESPONSE EXTRACTION
===================================================== */

function extractAIText(data, preferredKeys = []) {

    if (data === null || data === undefined) return "";

    if (typeof data === "string") {

        let value = data.trim();

        if (!value) return "";

        value = value.replace(/^```(?:json|text)?\s*/i, "");
        value = value.replace(/\s*```$/i, "");

        try {

            const parsed = JSON.parse(value);

            if (typeof parsed === "object" && parsed !== null) {
                const extracted = extractAIText(parsed, preferredKeys);
                if (extracted) return extracted;
            }

        } catch (error) {}

        return value;
    }

    if (Array.isArray(data)) {

        for (const item of data) {

            const text = extractAIText(item, preferredKeys);

            if (text) return text;

        }

        return "";
    }

    if (typeof data !== "object") return "";

    if (data.success === false) {

        throw new Error(data.error || "AI generation failed.");

    }

    if (Array.isArray(data.choices)) {

        const choice = data.choices[0];

        if (choice) {

            const content = extractAIText(
                choice.message?.content || choice.text,
                preferredKeys
            );

            if (content) return content;

        }

    }

    const ignored = new Set([
        "reasoning_content",
        "reasoning",
        "usage",
        "model",
        "id",
        "object",
        "created",
        "metadata"
    ]);

    const keys = [
        ...preferredKeys,
        "prompt",
        "story",
        "analysis",
        "result",
        "output",
        "text",
        "content",
        "data"
    ];

    for (const key of keys) {

        if (ignored.has(key)) continue;

        if (data[key] === undefined || data[key] === null) continue;

        const result = extractAIText(data[key], preferredKeys);

        if (result) return result;

    }

    return "";
}


/* =====================================================
   3. API CONNECTION
===================================================== */

async function callCreatorMagicAPI(endpoint, data) {

    const controller = new AbortController();

    const timeout = setTimeout(
        () => controller.abort(),
        CM_CONFIG.requestTimeout
    );

    try {

        const headers = {
            "Content-Type": "application/json",
            "Accept": "application/json"
        };
        const customerToken = localStorage.getItem("cm_auth_token") || "";
        if (customerToken) {
            headers["Authorization"] = "Bearer " + customerToken;
        }

        const response = await fetch(
            CM_CONFIG.apiURL.replace(/\/+$/, "") + endpoint,
            {
                method: "POST",
                headers,
                body: JSON.stringify(data),
                signal: controller.signal
            }
        );

        const responseText = await response.text();

        let result;

        try {

            result = responseText ? JSON.parse(responseText) : {};

        } catch (error) {

            throw new Error("Invalid server response.");

        }

        if (!response.ok || result.success === false) {

            throw new Error(
                result.error ||
                result.message ||
                "Generation failed. Please try again."
            );

        }

        // Refresh the account panel after a billed generation so the
        // customer immediately sees the new remaining credit balance.
        if (customerToken && typeof refreshCustomerAccount === "function") {
            try {
                await refreshCustomerAccount();
            } catch (refreshError) {
                console.warn("Could not refresh credit balance:", refreshError);
            }
        }

        return result;

    } catch (error) {

        console.error("CreatorMagic API:", error);

        if (error.name === "AbortError") {
            throw new Error("Request timed out. Please try again.");
        }

        if (error instanceof TypeError) {
            throw new Error("Connection failed. Check your internet.");
        }

        throw error;

    } finally {

        clearTimeout(timeout);

    }

}


/* =====================================================
   4. DESIGN
===================================================== */

function inputStyle() {

    return `
        width:100%;
        box-sizing:border-box;
        padding:13px;
        margin:8px 0 15px;
        border:1px solid #444;
        border-radius:10px;
        background:#17172b;
        color:white;
        font-size:15px;
        outline:none;
    `;

}

function buttonStyle() {

    return `
        padding:13px 20px;
        border:none;
        border-radius:10px;
        background:linear-gradient(135deg,#8b5cf6,#ec4899);
        color:white;
        font-size:15px;
        font-weight:bold;
        cursor:pointer;
        margin:6px 5px 6px 0;
    `;

}

function outputStyle() {

    return `
        width:100%;
        min-height:120px;
        box-sizing:border-box;
        padding:15px;
        margin-top:12px;
        background:#17172b;
        color:white;
        border:1px solid #444;
        border-radius:10px;
        line-height:1.7;
        white-space:pre-wrap;
        overflow-wrap:anywhere;
    `;

}

function labelStyle() {

    return `
        display:block;
        color:#e9d5ff;
        font-weight:bold;
        margin-top:10px;
    `;

}


/* =====================================================
   5. COMMON FUNCTIONS
===================================================== */

function escapeHTML(value) {

    return String(value).replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);

}

function getValue(id) {

    const element = document.getElementById(id);

    return element ? element.value.trim() : "";

}

function showOutput(id, content) {

    const element = document.getElementById(id);

    if (element) element.textContent = String(content ?? "");

}

function setLoading(button, loading) {

    if (!button) return;

    if (loading) {

        button.dataset.originalText = button.innerHTML;
        button.innerHTML = "⏳ Creating...";
        button.disabled = true;
        button.style.opacity = "0.6";

    } else {

        button.innerHTML = button.dataset.originalText || "Generate";
        button.disabled = false;
        button.style.opacity = "1";

    }

}


/* =====================================================
   6. COPY AND DOWNLOAD
===================================================== */

async function copyText(text) {

    if (!text) {
        alert("Generate content first.");
        return;
    }

    try {

        if (navigator.clipboard && window.isSecureContext) {

            await navigator.clipboard.writeText(text);

        } else {

            fallbackCopy(text);
            return;

        }

        alert("Copied successfully! 📋");

    } catch (error) {

        fallbackCopy(text);

    }

}

function fallbackCopy(text) {

    const textarea = document.createElement("textarea");

    textarea.value = text;
    textarea.style.position = "fixed";
    textarea.style.left = "-9999px";

    document.body.appendChild(textarea);

    textarea.select();

    try {

        document.execCommand("copy");
        alert("Copied successfully! 📋");

    } catch (error) {

        alert("Please copy manually.");

    }

    textarea.remove();

}

function downloadText(filename, content) {

    if (!content) {
        alert("Generate content first.");
        return;
    }

    const blob = new Blob(
        [content],
        { type: "text/plain;charset=utf-8" }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;
    link.download = filename;

    document.body.appendChild(link);

    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);

}


/* =====================================================
   7. MODAL
===================================================== */

function closeExistingModal() {

    const modal = document.getElementById("creatorMagicModal");

    if (modal) modal.remove();

    document.body.style.overflow = "";

}

function createModal(title, subtitle, content) {

    closeExistingModal();

    const modal = document.createElement("div");

    modal.id = "creatorMagicModal";

    modal.style.cssText = `
        position:fixed;
        inset:0;
        z-index:99999;
        background:rgba(0,0,0,.88);
        display:flex;
        justify-content:center;
        align-items:center;
        padding:12px;
        overflow-y:auto;
        box-sizing:border-box;
    `;

    modal.innerHTML = `

        <div style="
            width:100%;
            max-width:750px;
            max-height:94vh;
            overflow-y:auto;
            box-sizing:border-box;
            background:#101024;
            color:white;
            padding:22px;
            border-radius:18px;
            border:1px solid #7c3aed;
        ">

            <div style="
                display:flex;
                justify-content:space-between;
                align-items:center;
                gap:10px;
            ">

                <h2 style="color:#c4b5fd;margin:0;">
                    ${escapeHTML(title)}
                </h2>

                <button onclick="closeTool()" style="
                    background:#ef4444;
                    color:white;
                    border:none;
                    border-radius:8px;
                    padding:9px 14px;
                    cursor:pointer;
                ">✕</button>

            </div>

            <p style="color:#cbd5e1;margin:12px 0 20px;">
                ${escapeHTML(subtitle)}
            </p>

            ${content}

        </div>

    `;

    modal.addEventListener("click", event => {

        if (event.target === modal) closeTool();

    });

    document.body.style.overflow = "hidden";

    document.body.appendChild(modal);

}

function closeTool() {

    closeExistingModal();

}


/* =====================================================
   8. STUDIO NAVIGATION
===================================================== */

function openTool(tool) {

    const studios = {
        image: openImageStudio,
        video: openVideoStudio,
        reel: openReelStudio,
        story: openStoryStudio
    };

    if (tool === "source") {

        alert("Source to Video Studio is temporarily disabled.");
        return;

    }

    if (studios[tool]) {

        studios[tool]();

    } else {

        alert("Studio not found.");

    }

}


/* =====================================================
   9. AI IMAGE STUDIO
===================================================== */

function openImageStudio() {

    const content = `

        <label style="${labelStyle()}">Describe Your Image</label>

        <textarea id="imageIdea"
            placeholder="Describe your image idea..."
            style="${inputStyle()}height:110px;"></textarea>

        <label style="${labelStyle()}">Art Style</label>

        <select id="imageStyle" style="${inputStyle()}">
            <option value="Premium 3D animation">Pixar Inspired 3D</option>
            <option value="Cinematic 3D animation">Cinematic 3D</option>
            <option value="Photorealistic photography">Realistic Photography</option>
            <option value="Anime illustration">Anime</option>
            <option value="Children's storybook illustration">Children's Illustration</option>
            <option value="Fantasy digital artwork">Fantasy Art</option>
            <option value="Watercolour painting">Watercolour</option>
        </select>

        <label style="${labelStyle()}">Lighting</label>

        <select id="imageLighting" style="${inputStyle()}">
            <option value="Cinematic lighting">Cinematic</option>
            <option value="Golden hour sunlight">Golden Hour</option>
            <option value="Natural daylight">Natural Daylight</option>
            <option value="Magical lighting">Magical</option>
            <option value="Professional studio lighting">Studio</option>
        </select>

        <label style="${labelStyle()}">Image Ratio</label>

        <select id="imageRatio" style="${inputStyle()}">
            <option value="1:1">Square</option>
            <option value="9:16">Portrait</option>
            <option value="16:9">Landscape</option>
        </select>

        <label style="${labelStyle()}">Quality</label>

        <select id="imageQuality" style="${inputStyle()}">
            <option value="Ultra detailed professional quality">Ultra Detailed</option>
            <option value="High quality realistic textures">High Detail</option>
            <option value="Professional commercial quality">Professional</option>
        </select>

        <button id="imageGenerateButton"
            onclick="generateImagePrompt()"
            style="${buttonStyle()}">
            ✨ Generate Image Prompt
        </button>

        <div id="imageResult" style="${outputStyle()}">
            Your image prompt will appear here.
        </div>

        <button onclick="copyImagePrompt()" style="${buttonStyle()}">📋 Copy</button>

        <button onclick="downloadImagePrompt()" style="${buttonStyle()}">⬇️ Download</button>

        <p style="color:#c4b5fd;font-size:12px;">
            Prompt generation only. Actual image generation is disabled.
        </p>

    `;

    createModal("✨ AI Image Studio", "Create professional image prompts.", content);

}

async function generateImagePrompt() {

    const idea = getValue("imageIdea");

    if (!idea) {
        alert("Describe your image first.");
        return;
    }

    const button = document.getElementById("imageGenerateButton");

    if (button.disabled) return;

    setLoading(button, true);

    showOutput("imageResult", "✨ Creating your image prompt...");

    try {

        const result = await callCreatorMagicAPI("/api/image", {

            prompt: SHORT_RULES + "\nCreate one concise professional image-generation prompt. Preserve important visual details. Idea: " + idea,

            idea: idea,

            style: getValue("imageStyle"),
            lighting: getValue("imageLighting"),
            ratio: getValue("imageRatio"),
            quality: getValue("imageQuality")

        });

        const prompt = extractAIText(result, ["prompt", "result", "output", "text"]);

        if (!prompt) throw new Error("Empty image prompt.");

        window.currentImagePrompt = prompt;

        showOutput("imageResult", prompt);

    } catch (error) {

        showOutput("imageResult", "Error: " + error.message);
        alert(error.message);

    } finally {

        setLoading(button, false);

    }

}

function copyImagePrompt() {
    copyText(window.currentImagePrompt);
}

function downloadImagePrompt() {
    downloadText("CreatorMagic-Image-Prompt.txt", window.currentImagePrompt);
}


/* =====================================================
   10. AI VIDEO STUDIO
===================================================== */

function openVideoStudio() {

    const content = `

        <label style="${labelStyle()}">Describe Your Video</label>

        <textarea id="videoIdea"
            placeholder="Describe your video idea..."
            style="${inputStyle()}height:110px;"></textarea>

        <label style="${labelStyle()}">Video Style</label>

        <select id="videoStyle" style="${inputStyle()}">
            <option value="Premium cinematic 3D cartoon animation">Cinematic 3D Cartoon</option>
            <option value="Pixar-inspired 3D animation">Pixar Inspired</option>
            <option value="Photorealistic cinematic video">Realistic</option>
            <option value="Fantasy animation">Fantasy</option>
            <option value="Professional anime animation">Anime</option>
            <option value="Children's animation">Children's Animation</option>
        </select>

        <label style="${labelStyle()}">Duration</label>

        <select id="videoDuration" style="${inputStyle()}">
            <option value="5 seconds">5 Seconds</option>
            <option value="10 seconds">10 Seconds</option>
            <option value="15 seconds">15 Seconds</option>
            <option value="20 seconds">20 Seconds</option>
            <option value="30 seconds">30 Seconds</option>
            <option value="60 seconds">60 Seconds</option>
        </select>

        <label style="${labelStyle()}">Camera Movement</label>

        <select id="videoCamera" style="${inputStyle()}">
            <option value="Smooth tracking shot">Tracking Shot</option>
            <option value="Slow zoom in">Zoom In</option>
            <option value="Smooth zoom out">Zoom Out</option>
            <option value="Aerial drone movement">Drone</option>
            <option value="360 degree camera rotation">360 Rotation</option>
            <option value="Dynamic camera movement">Dynamic</option>
            <option value="Slow cinematic pan">Cinematic Pan</option>
        </select>

        <label style="${labelStyle()}">Animation</label>

        <select id="videoAnimation" style="${inputStyle()}">
            <option value="Smooth natural character movements">Smooth Animation</option>
            <option value="Detailed facial expressions">Facial Expressions</option>
            <option value="Professional 3D animation">3D Animation</option>
            <option value="Natural environmental animation">Environmental</option>
        </select>

        <button id="videoGenerateButton"
            onclick="generateVideoPrompt()"
            style="${buttonStyle()}">
            🎬 Generate Video Prompt
        </button>

        <div id="generatedVideo" style="${outputStyle()}">
            Your video prompt will appear here.
        </div>

        <button onclick="copyVideoPrompt()" style="${buttonStyle()}">📋 Copy</button>

        <button onclick="downloadVideoPrompt()" style="${buttonStyle()}">⬇️ Download</button>

    `;

    createModal("🎬 AI Video Studio", "Create cinematic video prompts.", content);

}

async function generateVideoPrompt() {

    const idea = getValue("videoIdea");

    if (!idea) {
        alert("Enter your video idea.");
        return;
    }

    const button = document.getElementById("videoGenerateButton");

    if (button.disabled) return;

    setLoading(button, true);

    showOutput("generatedVideo", "🎬 Creating your video prompt...");

    try {

        const result = await callCreatorMagicAPI("/api/video", {

            prompt: SHORT_RULES + "\nCreate one concise cinematic video-generation prompt. Include subject action, environment, camera movement and animation. Avoid repetition. Idea: " + idea,

            style: getValue("videoStyle"),
            duration: getValue("videoDuration"),
            camera: getValue("videoCamera"),
            animation: getValue("videoAnimation"),
            quality: "Professional cinematic quality"

        });

        const prompt = extractAIText(result, ["prompt", "result", "output", "text"]);

        if (!prompt) throw new Error("Empty video prompt.");

        window.currentVideoPrompt = prompt;

        showOutput("generatedVideo", prompt);

    } catch (error) {

        showOutput("generatedVideo", "Error: " + error.message);
        alert(error.message);

    } finally {

        setLoading(button, false);

    }

}

function copyVideoPrompt() {
    copyText(window.currentVideoPrompt);
}

function downloadVideoPrompt() {
    downloadText("CreatorMagic-Video-Prompt.txt", window.currentVideoPrompt);
}


/* =====================================================
   11. INSTAGRAM REEL STUDIO
===================================================== */

function openReelStudio() {

    const content = `

        <label style="${labelStyle()}">Reel Topic</label>

        <textarea id="reelTopic"
            placeholder="Enter your reel topic..."
            style="${inputStyle()}height:100px;"></textarea>

        <label style="${labelStyle()}">Category</label>

        <select id="reelCategory" style="${inputStyle()}">
            <option value="Educational">Educational</option>
            <option value="Kids Learning">Kids Learning</option>
            <option value="Motivational">Motivational</option>
            <option value="Devotional">Devotional</option>
            <option value="Entertainment">Entertainment</option>
            <option value="Funny">Funny</option>
            <option value="Storytelling">Storytelling</option>
            <option value="Business">Business</option>
        </select>

        <label style="${labelStyle()}">Language</label>

        <select id="reelLanguage" style="${inputStyle()}">
            <option value="English">English</option>
            <option value="Hindi">Hindi</option>
            <option value="Marathi">Marathi</option>
        </select>

        <label style="${labelStyle()}">Duration</label>

        <select id="reelDuration" style="${inputStyle()}">
            <option value="15 seconds">15 Seconds</option>
            <option value="30 seconds">30 Seconds</option>
            <option value="45 seconds">45 Seconds</option>
            <option value="60 seconds">60 Seconds</option>
        </select>

        <button id="reelGenerateButton"
            onclick="generateReel()"
            style="${buttonStyle()}">
            🚀 Generate Reel
        </button>

        <div id="generatedReel" style="${outputStyle()}">
            Your reel content will appear here.
        </div>

        <button onclick="copyReel()" style="${buttonStyle()}">📋 Copy</button>

        <button onclick="downloadReel()" style="${buttonStyle()}">⬇️ Download</button>

    `;

    createModal("📱 Instagram Reel Studio", "Create engaging social media reels.", content);

}

async function generateReel() {

    const topic = getValue("reelTopic");

    if (!topic) {
        alert("Enter your reel topic.");
        return;
    }

    const button = document.getElementById("reelGenerateButton");

    if (button.disabled) return;

    setLoading(button, true);

    showOutput("generatedReel", "🚀 Creating your reel...");

    try {

        const result = await callCreatorMagicAPI("/api/reel", {

            topic: topic + "\n\n" + SHORT_RULES +
                "\nCreate a concise reel package: one hook, short script, caption and 5 relevant hashtags. Respect selected duration.",

            niche: getValue("reelCategory"),
            language: getValue("reelLanguage"),
            duration: getValue("reelDuration")

        });

        const reel = extractAIText(result, ["result", "story", "prompt", "output", "text"]);

        if (!reel) throw new Error("Empty reel content.");

        window.currentReel = reel;

        showOutput("generatedReel", reel);

    } catch (error) {

        showOutput("generatedReel", "Error: " + error.message);
        alert(error.message);

    } finally {

        setLoading(button, false);

    }

}

function copyReel() {
    copyText(window.currentReel);
}

function downloadReel() {
    downloadText("CreatorMagic-Instagram-Reel.txt", window.currentReel);
}


/* =====================================================
   12. AI STORY STUDIO
===================================================== */

function openStoryStudio() {

    const content = `

        <label style="${labelStyle()}">Story Idea</label>

        <textarea id="storyIdea"
            placeholder="Describe your story idea..."
            style="${inputStyle()}height:100px;"></textarea>

        <label style="${labelStyle()}">Story Category</label>

        <select id="storyCategory" style="${inputStyle()}">
            <option value="Moral Story">Moral Story</option>
            <option value="Bedtime Story">Bedtime Story</option>
            <option value="Adventure Story">Adventure Story</option>
            <option value="Animal Story">Animal Story</option>
            <option value="Educational Story">Educational Story</option>
            <option value="Fantasy Story">Fantasy Story</option>
            <option value="Devotional Story">Devotional Story</option>
        </select>

        <label style="${labelStyle()}">Language</label>

        <select id="storyLanguage" style="${inputStyle()}">
            <option value="English">English</option>
            <option value="Hindi">Hindi</option>
            <option value="Marathi">Marathi</option>
        </select>

        <label style="${labelStyle()}">Art Style</label>

        <select id="storyStyle" style="${inputStyle()}">
            <option value="Pixar-inspired 3D animation">Pixar Inspired 3D</option>
            <option value="Cinematic 3D cartoon">Cinematic 3D</option>
            <option value="Watercolour illustration">Watercolour</option>
            <option value="Fantasy digital artwork">Fantasy</option>
            <option value="Children's storybook illustration">Children's Illustration</option>
        </select>

        <button id="storyGenerateButton"
            onclick="generateStory()"
            style="${buttonStyle()}">
            📖 Generate AI Story
        </button>

        <div id="generatedStory" style="${outputStyle()}">
            Your story will appear here.
        </div>

        <button onclick="copyStory()" style="${buttonStyle()}">📋 Copy</button>

        <button onclick="downloadStory()" style="${buttonStyle()}">⬇️ Download</button>

    `;

    createModal("📚 AI Story Studio", "Create original stories.", content);

}

async function generateStory() {

    const idea = getValue("storyIdea");

    if (!idea) {
        alert("Enter your story idea.");
        return;
    }

    const button = document.getElementById("storyGenerateButton");

    if (button.disabled) return;

    setLoading(button, true);

    showOutput("generatedStory", "📖 Creating your story...");

    try {

        const result = await callCreatorMagicAPI("/api/story", {

            topic: idea + "\n\n" + SHORT_RULES +
                "\nCreate a short, complete and engaging children's story. Use simple language, original characters and a clear ending. Avoid unnecessary explanations.",

            prompt: idea,

            characters: "Create suitable original characters",
            age: "Children",
            language: getValue("storyLanguage"),
            category: getValue("storyCategory"),
            style: getValue("storyStyle")

        });

        const story = extractAIText(result, ["story", "result", "prompt", "output", "text"]);

        if (!story) throw new Error("Empty story content.");

        window.currentStory = story;

        showOutput("generatedStory", story);

    } catch (error) {

        showOutput("generatedStory", "Error: " + error.message);
        alert(error.message);

    } finally {

        setLoading(button, false);

    }

}

function copyStory() {
    copyText(window.currentStory);
}

function downloadStory() {
    downloadText("CreatorMagic-AI-Story.txt", window.currentStory);
}


/* =====================================================
   13. SOURCE TO VIDEO
   ORIGINAL FUNCTIONALITY PRESERVED
   INTERFACE HIDDEN
===================================================== */

function addSourceTextInput() {

    const sourceURL = document.getElementById("sourceURL");

    if (!sourceURL) return;

    if (document.getElementById("sourceContent")) return;

    const container = sourceURL.parentElement;

    const wrapper = document.createElement("div");

    wrapper.innerHTML = `

        <label style="${labelStyle()}">
            Source Transcript / Article Content
        </label>

        <textarea id="sourceContent"
            placeholder="Paste transcript or article..."
            style="${inputStyle()}height:180px;"></textarea>

    `;

    const result = document.getElementById("sourceResult");

    if (result) {
        container.insertBefore(wrapper, result);
    } else {
        container.appendChild(wrapper);
    }

}

function openSourceStudio() {

    const section = document.getElementById("sourceStudio");

    if (section) section.style.display = "none";

    alert("Source to Video Studio is temporarily disabled.");

}

function validateSourceURL(url) {

    try {

        const parsed = new URL(url);

        return ["https:", "http:"].includes(parsed.protocol);

    } catch (error) {

        return false;

    }

}

async function analyseSource() {

    addSourceTextInput();

    const url = getValue("sourceURL");
    const sourceText = getValue("sourceContent");

    const videoType = getValue("sourceVideoType");
    const language = getValue("sourceLanguage");
    const duration = getValue("sourceDuration");

    if (!url && !sourceText) {
        alert("Please enter source content.");
        return;
    }

    if (url && !validateSourceURL(url)) {
        alert("Enter a valid URL.");
        return;
    }

    if (!sourceText || sourceText.length < 100) {
        alert("Paste at least 100 characters of source text.");
        return;
    }

    if (sourceText.length > CM_CONFIG.maxSourceLength) {
        alert("Limit source content to 18,000 characters.");
        return;
    }

    const result = document.getElementById("sourceResult");

    if (!result) return;

    result.textContent = "Analysing source...";

    try {

        const aiResult = await callCreatorMagicAPI("/api/source-to-video", {

            transcript: sourceText,
            videoType: videoType,
            language: language,
            duration: duration

        });

        window.currentSourceStoryboard = extractAIText(
            aiResult,
            ["analysis", "result", "output", "text"]
        );

        if (!window.currentSourceStoryboard) {
            throw new Error("Empty source analysis.");
        }

        result.textContent = window.currentSourceStoryboard;

    } catch (error) {

        result.textContent = "Analysis Error: " + error.message;

    }

}

function generateSourceVideo() {
    analyseSource();
}

function copySourceVideo() {
    copyText(window.currentSourceStoryboard);
}



/* =====================================================
   CUSTOMER AUTHENTICATION + ACCOUNT + MANUAL UPI
   Integrated with the supplied Worker v4.1 routes.
===================================================== */

const CM_ACCOUNT = {
    tokenKey: "cm_auth_token",
    customerKey: "cm_customer",
    upiId: "tejashi@ybl",
    adminEmail: "kidss1y7s@gmail.com",
    plans: {
        starter: { name: "Starter", amount: 99, credits: 100 },
        creator: { name: "Creator", amount: 399, credits: 500 },
        pro: { name: "Pro", amount: 999, credits: 1500 }
    }
};

function getCustomerToken() {
    return localStorage.getItem(CM_ACCOUNT.tokenKey) || "";
}

function setAccountStatus(id, message, success = false) {
    const element = document.getElementById(id);
    if (!element) return;
    element.textContent = message || "";
    element.classList.toggle("success", Boolean(success));
}

async function accountRequest(path, options = {}) {
    const headers = {
        "Accept": "application/json",
        ...(options.headers || {})
    };
    if (options.body !== undefined) headers["Content-Type"] = "application/json";
    const token = getCustomerToken();
    if (token) headers["Authorization"] = "Bearer " + token;

    const response = await fetch(CM_CONFIG.apiURL.replace(/\/+$/, "") + path, {
        method: options.method || "GET",
        headers,
        body: options.body === undefined ? undefined : JSON.stringify(options.body)
    });

    const text = await response.text();
    let result;
    try { result = text ? JSON.parse(text) : {}; }
    catch (_) { throw new Error("The server returned an invalid response."); }

    if (!response.ok || result.success === false) {
        throw new Error(result.error || result.message || "Request failed.");
    }
    return result;
}

async function requestCustomerOTP(event) {
    event.preventDefault();
    const email = getValue("loginEmail").toLowerCase();
    const button = document.getElementById("requestOtpButton");
    if (button) { button.disabled = true; button.textContent = "Sending OTP..."; }
    setAccountStatus("loginStatus", "Sending OTP to your email...");

    try {
        const result = await accountRequest("/api/auth/request-otp", {
            method: "POST", body: { email }
        });
        document.getElementById("verifyOtpForm").hidden = false;
        document.getElementById("loginEmail").readOnly = true;
        setAccountStatus("loginStatus", result.message || "OTP sent. Check your email.", true);
        document.getElementById("loginOtp").focus();
    } catch (error) {
        setAccountStatus("loginStatus", error.message);
    } finally {
        if (button) { button.disabled = false; button.textContent = "Send Login OTP"; }
    }
}

async function verifyCustomerOTP(event) {
    event.preventDefault();
    const email = getValue("loginEmail").toLowerCase();
    const otp = getValue("loginOtp");
    const button = document.getElementById("verifyOtpButton");
    if (button) { button.disabled = true; button.textContent = "Verifying..."; }
    setAccountStatus("loginStatus", "Verifying your OTP...");

    try {
        const result = await accountRequest("/api/auth/verify-otp", {
            method: "POST", body: { email, otp }
        });
        if (!result.token) throw new Error("Login succeeded but no session token was returned.");
        localStorage.setItem(CM_ACCOUNT.tokenKey, result.token);
        localStorage.setItem(CM_ACCOUNT.customerKey, JSON.stringify(result.customer || {}));
        await refreshCustomerAccount();
        setAccountStatus("loginStatus", result.message || "Login successful.", true);
    } catch (error) {
        setAccountStatus("loginStatus", error.message);
    } finally {
        if (button) { button.disabled = false; button.textContent = "Verify OTP & Login"; }
    }
}

function resetOtpLogin() {
    const email = document.getElementById("loginEmail");
    const otpForm = document.getElementById("verifyOtpForm");
    const otp = document.getElementById("loginOtp");
    if (email) { email.readOnly = false; email.focus(); }
    if (otpForm) otpForm.hidden = true;
    if (otp) otp.value = "";
    setAccountStatus("loginStatus", "");
}

async function refreshCustomerAccount() {
    if (!getCustomerToken()) {
        showLoggedOutAccount();
        return;
    }
    try {
        const result = await accountRequest("/api/auth/me");
        const customer = result.customer;
        localStorage.setItem(CM_ACCOUNT.customerKey, JSON.stringify(customer));
        renderCustomerDashboard(customer);
        await loadCustomerPaymentHistory();
        await loadPaymentPackages();
    } catch (error) {
        localStorage.removeItem(CM_ACCOUNT.tokenKey);
        localStorage.removeItem(CM_ACCOUNT.customerKey);
        showLoggedOutAccount();
        setAccountStatus("loginStatus", "Your session expired. Please log in again.");
    }
}

function showLoggedOutAccount() {
    const loginCard = document.getElementById("loginCard");
    const dashboard = document.getElementById("customerDashboard");
    if (loginCard) loginCard.hidden = false;
    if (dashboard) dashboard.hidden = true;
    const paymentEmail = document.getElementById("paymentCustomerEmail");
    if (paymentEmail) paymentEmail.textContent = "Login required to submit payment.";
    const form = document.getElementById("upiPaymentForm");
    if (form) {
        form.querySelectorAll("input, select, button").forEach(el => el.disabled = true);
    }
}

function renderCustomerDashboard(customer) {
    const loginCard = document.getElementById("loginCard");
    const dashboard = document.getElementById("customerDashboard");
    if (loginCard) loginCard.hidden = true;
    if (dashboard) dashboard.hidden = false;

    const email = document.getElementById("dashboardEmail");
    const credits = document.getElementById("customerCredits");
    const role = document.getElementById("customerRole");
    const paymentEmail = document.getElementById("paymentCustomerEmail");
    if (email) email.textContent = customer.email || "";
    if (credits) credits.textContent = Number(customer.credits || 0).toLocaleString("en-IN");
    if (role) role.textContent = customer.role || "Customer";
    if (paymentEmail) paymentEmail.textContent = "Signed in as: " + (customer.email || "");

    const adminPanel = document.getElementById("adminPanel");
    if (adminPanel) {
        adminPanel.hidden = (String(customer.email || "").toLowerCase() !== CM_ACCOUNT.adminEmail);
    }

    const form = document.getElementById("upiPaymentForm");
    if (form) form.querySelectorAll("input, select, button").forEach(el => el.disabled = false);
}

async function customerLogout() {
    try {
        if (getCustomerToken()) {
            await accountRequest("/api/auth/logout", { method: "POST", body: {} });
        }
    } catch (error) {
        console.warn("Logout request:", error.message);
    }
    localStorage.removeItem(CM_ACCOUNT.tokenKey);
    localStorage.removeItem(CM_ACCOUNT.customerKey);
    showLoggedOutAccount();
    setAccountStatus("loginStatus", "You have been logged out.", true);
    document.getElementById("loginEmail").value = "";
    resetOtpLogin();
}

async function loadPaymentPackages() {
    try {
        const result = await accountRequest("/api/payments/packages");
        if (result.upiId) {
            const upi = document.getElementById("paymentUpiId");
            if (upi) upi.textContent = result.upiId;
            CM_ACCOUNT.upiId = result.upiId;
        }
        const select = document.getElementById("paymentPlan");
        if (select && Array.isArray(result.packages)) {
            const current = select.value;
            select.innerHTML = '<option value="">Choose a plan</option>' +
                result.packages.map(p =>
                    `<option value="${escapeHTML(p.id)}">${escapeHTML(p.name)} — ₹${Number(p.amount)} / ${Number(p.credits).toLocaleString("en-IN")} credits</option>`
                ).join("");
            select.value = current;
        }
    } catch (error) {
        console.warn("Could not load payment packages:", error.message);
    }
}

function selectPaymentPlan(planKey) {
    const selector = document.getElementById("paymentPlan");
    if (selector) selector.value = planKey;
    document.getElementById("payment")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function copyPaymentUPI() {
    const upi = CM_ACCOUNT.upiId || "tejashi@ybl";
    try {
        await navigator.clipboard.writeText(upi);
        setAccountStatus("paymentStatus", "UPI ID copied: " + upi, true);
    } catch (_) {
        setAccountStatus("paymentStatus", "Please copy this UPI ID: " + upi, true);
    }
}

async function submitUPIPayment(event) {
    event.preventDefault();
    if (!getCustomerToken()) {
        setAccountStatus("paymentStatus", "Please log in with your email OTP before submitting payment.");
        document.getElementById("account")?.scrollIntoView({ behavior: "smooth" });
        return;
    }

    const packageId = getValue("paymentPlan");
    const upiTransactionId = getValue("upiTransactionId");
    if (!CM_ACCOUNT.plans[packageId]) {
        setAccountStatus("paymentStatus", "Please select a valid credit package.");
        return;
    }
    if (!/^[A-Za-z0-9-]{6,35}$/.test(upiTransactionId.replace(/\s+/g, ""))) {
        setAccountStatus("paymentStatus", "Enter a valid UPI transaction ID / UTR (6–35 letters or numbers).");
        return;
    }

    const button = document.getElementById("paymentSubmitButton");
    if (button) { button.disabled = true; button.textContent = "Submitting..."; }
    setAccountStatus("paymentStatus", "Submitting your payment details...");

    try {
        const result = await accountRequest("/api/payments/upi/submit", {
            method: "POST",
            body: { packageId, upiTransactionId }
        });
        setAccountStatus("paymentStatus", result.message || "Payment submitted. Waiting for admin approval.", true);
        document.getElementById("upiTransactionId").value = "";
        await loadCustomerPaymentHistory();
    } catch (error) {
        setAccountStatus("paymentStatus", error.message);
    } finally {
        if (button) { button.disabled = false; button.textContent = "Submit Payment Details"; }
    }
}

function paymentStatusLabel(status) {
    const value = String(status || "pending").toLowerCase();
    const label = value.charAt(0).toUpperCase() + value.slice(1);
    return `<span class="payment-status-pill status-${escapeHTML(value)}">${escapeHTML(label)}</span>`;
}

async function loadCustomerPaymentHistory() {
    const container = document.getElementById("customerPaymentHistory");
    if (!container || !getCustomerToken()) return;
    container.innerHTML = '<p class="account-note">Loading your payment history...</p>';
    try {
        const result = await accountRequest("/api/payments/history");
        const payments = result.payments || [];
        if (!payments.length) {
            container.innerHTML = '<p class="account-note">No payments submitted yet.</p>';
            return;
        }
        container.innerHTML = payments.map(payment => `
            <article class="history-item">
                <div class="history-item-top">
                    <strong>₹${Number(payment.amount || 0).toLocaleString("en-IN")} · ${Number(payment.credits || 0).toLocaleString("en-IN")} credits</strong>
                    ${paymentStatusLabel(payment.status)}
                </div>
                <div class="history-meta">UTR: ${escapeHTML(payment.upiTransactionId || "—")}</div>
                <div class="history-meta">Submitted: ${escapeHTML(payment.createdAt ? new Date(payment.createdAt).toLocaleString("en-IN") : "—")}</div>
                ${payment.adminNote ? `<div class="history-note">Admin note: ${escapeHTML(payment.adminNote)}</div>` : ""}
            </article>
        `).join("");
    } catch (error) {
        container.innerHTML = `<p class="account-note">${escapeHTML(error.message)}</p>`;
    }
}

async function loadAdminPayments() {
    const secret = getValue("adminSecret");
    if (!secret) {
        setAccountStatus("adminPaymentStatus", "Enter your Cloudflare ADMIN_SECRET first.");
        return;
    }
    const container = document.getElementById("adminPaymentQueue");
    if (container) container.innerHTML = '<p class="account-note">Loading payment queue...</p>';
    setAccountStatus("adminPaymentStatus", "");
    try {
        const result = await accountRequest("/api/admin/payments?status=pending", {
            headers: { "X-Admin-Secret": secret }
        });
        if (!result.payments?.length) {
            if (container) container.innerHTML = '<p class="account-note">No pending payments.</p>';
            setAccountStatus("adminPaymentStatus", "Payment queue loaded.", true);
            return;
        }
        if (container) container.innerHTML = result.payments.map(payment => `
            <article class="history-item admin-payment-item">
                <div class="history-item-top">
                    <strong>${escapeHTML(payment.email || "")}</strong>
                    ${paymentStatusLabel(payment.status)}
                </div>
                <div class="history-meta">₹${Number(payment.amount || 0).toLocaleString("en-IN")} · ${Number(payment.credits || 0).toLocaleString("en-IN")} credits</div>
                <div class="history-meta">UTR: ${escapeHTML(payment.upiTransactionId || "—")}</div>
                <div class="history-meta">Submitted: ${escapeHTML(payment.createdAt ? new Date(payment.createdAt).toLocaleString("en-IN") : "—")}</div>
                <label>Admin note</label>
                <input class="admin-note-input" id="adminNote-${escapeHTML(payment.id)}" type="text" maxlength="500" placeholder="Optional note">
                <div class="admin-actions">
                    <button type="button" class="approve-payment-button" onclick="reviewManualPayment('${escapeHTML(payment.id)}','approve')">Approve & Add Credits</button>
                    <button type="button" class="reject-payment-button" onclick="reviewManualPayment('${escapeHTML(payment.id)}','reject')">Reject</button>
                </div>
            </article>
        `).join("");
        setAccountStatus("adminPaymentStatus", "Pending payments loaded.", true);
    } catch (error) {
        if (container) container.innerHTML = "";
        setAccountStatus("adminPaymentStatus", error.message);
    }
}

async function reviewManualPayment(paymentId, action) {
    const secret = getValue("adminSecret");
    const note = document.getElementById("adminNote-" + paymentId)?.value || "";
    const endpoint = action === "approve" ? "/api/admin/payments/approve" : "/api/admin/payments/reject";
    const confirmText = action === "approve"
        ? "Approve this payment and add its credits to the customer?"
        : "Reject this payment? No credits will be added.";
    if (!window.confirm(confirmText)) return;

    try {
        const result = await accountRequest(endpoint, {
            method: "POST",
            headers: { "X-Admin-Secret": secret },
            body: { paymentId, adminNote: note }
        });
        setAccountStatus("adminPaymentStatus", result.message || "Payment updated.", true);
        await loadAdminPayments();
        await loadCustomerPaymentHistory();
    } catch (error) {
        setAccountStatus("adminPaymentStatus", error.message);
    }
}

/* =====================================================
   14. KEYBOARD SUPPORT
===================================================== */

document.addEventListener("keydown", event => {

    if (event.key === "Escape") closeTool();

});


/* =====================================================
   15. STARTUP
===================================================== */

function initializeCreatorMagic() {

    const sourceSection = document.getElementById("sourceStudio");

    if (sourceSection) sourceSection.style.display = "none";

    showLoggedOutAccount();
    loadPaymentPackages();
    if (getCustomerToken()) refreshCustomerAccount();

    console.log("--------------------------------");
    console.log("CREATORMAGIC AI LOADED");
    console.log("Version: " + CM_CONFIG.version);
    console.log("API: " + CM_CONFIG.apiURL);
    console.log("Image Studio: READY");
    console.log("Video Studio: READY");
    console.log("Reel Studio: READY");
    console.log("Story Studio: READY");
    console.log("Source to Video: HIDDEN");
    console.log("Short Output Edition: READY");
    console.log("--------------------------------");

}

if (document.readyState === "loading") {

    document.addEventListener(
        "DOMContentLoaded",
        initializeCreatorMagic
    );

} else {

    initializeCreatorMagic();

}


/* =====================================================
   END CREATORMAGIC AI VERSION 6.1 ACCOUNT + PAYMENT
===================================================== */
