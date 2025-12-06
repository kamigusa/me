import { Language, LiveModeVariant } from '../types';

interface LocalizedStrings {
  homeIntro: string;
  homePrompt: string;
  liveAssistStart: string;
  liveStreetStart: string;
  liveCookingStart: string;
  snapshotReadStart: string;
  futurePrepStart: string;
  audioPlayerStart: string;
  glaucomaSimStart: string;
  errorMic: string;
  errorCamera: string;
  processing: string;
  listening: string;
  thinking: string;
  back: string;
  // Audio Player
  audioTitle: string;
  audioNews: string;
  audioBook: string;
  audioRadio: string;
  playing: string;
  paused: string;
  // Glaucoma Sim Stages
  simStage1: string;
  simStage2: string;
  simStage3: string;
  simStage4: string;
  simNormal: string;
  // Waiting/Loading fillers
  waitingPhrases: string[];
}

export const strings: Record<Language, LocalizedStrings> = {
  en: {
    homeIntro: "Welcome. Please touch the eye icon in the center. Double tap for General Vision. Or hold and say 'Walking', 'Shopping', 'Relax', or 'Simulation'.",
    homePrompt: "Hold to Speak\n'Walk', 'Shop', 'Simulate'",
    liveAssistStart: "Live Eye. General mode.",
    liveStreetStart: "Street mode. I will watch for traffic and obstacles.",
    liveCookingStart: "Cooking mode. I will watch ingredients and safety.",
    snapshotReadStart: "Reading mode. I will read fine print.",
    futurePrepStart: "Future Prep.",
    audioPlayerStart: "Audio Player. Relax your eyes.",
    glaucomaSimStart: "Glaucoma Simulation. Experience future vision changes.",
    errorMic: "Microphone error.",
    errorCamera: "Camera error.",
    processing: "Thinking...",
    listening: "Listening...",
    thinking: "Thinking...",
    back: "Back",
    audioTitle: "Relax & Listen",
    audioNews: "Daily News",
    audioBook: "Audiobook",
    audioRadio: "Radio",
    playing: "Playing",
    paused: "Paused",
    simStage1: "Stage 1: Early stage. Slight loss of peripheral vision. Often unnoticed.",
    simStage2: "Stage 2: Mid stage. Peripheral vision narrows. Contrast decreases.",
    simStage3: "Stage 3: Advanced. Tunnel vision. Walking becomes difficult without scanning.",
    simStage4: "Stage 4: Severe. Central vision only. Significant impairment.",
    simNormal: "Normal Vision.",
    waitingPhrases: [
        "Let's play a word game while I look. Apple... Elephant... Tiger... Robot.",
        "Did you know? Blinking helps keep your eyes moisturized.",
        "Analyzing the image... Just a moment longer.",
        "Take a deep breath. Inhale... Exhale...",
        "I'm checking the details carefully for you."
    ]
  },
  ja: {
    homeIntro: "こんにちは。画面中央の目のアイコンをタッチしてください。ダブルタップで通常モード。または長押しして「散歩」「買い物」「シミュレーション」と言ってください。",
    homePrompt: "長押しして話す\n「散歩」「シミュレーション」",
    liveAssistStart: "ライブアイ。通常モード。",
    liveStreetStart: "外出モード。信号、車、足元を注意深く見ます。",
    liveCookingStart: "料理モード。手元や火の元を確認します。",
    snapshotReadStart: "読むモード。賞味期限や成分表示を読みます。",
    futurePrepStart: "未来への準備。",
    audioPlayerStart: "オーディオプレイヤー。目を休めましょう。",
    glaucomaSimStart: "緑内障シミュレーション。視野の変化を体験します。",
    errorMic: "マイクエラー。",
    errorCamera: "カメラエラー。",
    processing: "考え中...",
    listening: "聞いています...",
    thinking: "思考中...",
    back: "戻る",
    audioTitle: "オーディオ",
    audioNews: "毎日のニュース",
    audioBook: "オーディオブック",
    audioRadio: "ラジオ",
    playing: "再生中",
    paused: "停止中",
    simStage1: "ステージ1：初期。周辺の視野が少し欠けますが、気づかないことが多いです。",
    simStage2: "ステージ2：中期。視野が狭くなり、暗く感じることが増えます。",
    simStage3: "ステージ3：進行期。トンネルのように視野が狭窄します。歩行時に周囲確認が必要です。",
    simStage4: "ステージ4：末期。中心しか見えません。日常生活に大きな支障が出ます。",
    simNormal: "正常な見え方です。",
    waitingPhrases: [
        "考え中です... しりとりしましょう。りんご... ゴリラ... ラッパ... パイナップル。",
        "待っている間に深呼吸しましょう。大きく吸って... 吐いて...",
        "今日の豆知識。まばたきは目の乾燥を防ぐのに効果的ですよ。",
        "一生懸命読んでいます。もう少しお待ちください。",
        "ネットワークの向こうで解析中です。今日はどんな一日ですか？"
    ]
  },
  es: {
    homeIntro: "Bienvenido. Toque el icono del ojo en el centro. Toque dos veces para visión general. O diga 'Caminar', 'Simulación'.",
    homePrompt: "Mantener para hablar",
    liveAssistStart: "Modo General.",
    liveStreetStart: "Modo Calle.",
    liveCookingStart: "Modo Cocina.",
    snapshotReadStart: "Modo Lectura.",
    futurePrepStart: "Preparación.",
    audioPlayerStart: "Reproductor de audio.",
    glaucomaSimStart: "Simulación de Glaucoma.",
    errorMic: "Error de micrófono.",
    errorCamera: "Error de cámara.",
    processing: "Procesando...",
    listening: "Escuchando...",
    thinking: "Pensando...",
    back: "Atrás",
    audioTitle: "Audio",
    audioNews: "Noticias",
    audioBook: "Audiolibro",
    audioRadio: "Radio",
    playing: "Reproduciendo",
    paused: "Pausado",
    simStage1: "Etapa 1: Pérdida leve de visión periférica.",
    simStage2: "Etapa 2: La visión periférica se estrecha.",
    simStage3: "Etapa 3: Visión de túnel.",
    simStage4: "Etapa 4: Visión central solamente.",
    simNormal: "Visión normal.",
    waitingPhrases: [
        "Jugando a las palabras... Manzana... Árbol... Luz...",
        "Respira profundo... Inhala... Exhala...",
        "Estoy analizando la imagen con cuidado.",
        "¿Sabías que parpadear ayuda a hidratar los ojos?",
        "Un momento, estoy pensando."
    ]
  },
  zh: {
    homeIntro: "欢迎。请触摸屏幕中央的眼睛图标。双击进入通用模式。或长按说“走路”、“模拟”。",
    homePrompt: "长按说话",
    liveAssistStart: "通用模式。",
    liveStreetStart: "街道模式。",
    liveCookingStart: "烹饪模式。",
    snapshotReadStart: "阅读模式。",
    futurePrepStart: "未来准备。",
    audioPlayerStart: "音频播放器。",
    glaucomaSimStart: "青光眼模拟。",
    errorMic: "麦克风错误。",
    errorCamera: "相机错误。",
    processing: "处理中...",
    listening: "聆听中...",
    thinking: "思考中...",
    back: "返回",
    audioTitle: "音频",
    audioNews: "新闻",
    audioBook: "有声书",
    audioRadio: "收音机",
    playing: "播放中",
    paused: "暂停",
    simStage1: "第一阶段：周边视力轻微丧失。",
    simStage2: "第二阶段：视野变窄。",
    simStage3: "第三阶段：管状视野。",
    simStage4: "第四阶段：仅中心视力。",
    simNormal: "正常视力。",
    waitingPhrases: [
        "正在思考... 我们来玩成语接龙吧。",
        "深呼吸... 吸气... 呼气...",
        "正在仔细分析图像，请稍候。",
        "你知道吗？眨眼有助于保持眼睛湿润。",
        "马上就好..."
    ]
  },
  fr: {
    homeIntro: "Bienvenue. Touchez l'icône de l'œil au centre. Appuyez deux fois pour le mode général. Ou dites 'Marcher', 'Simulation'.",
    homePrompt: "Maintenir pour parler",
    liveAssistStart: "Mode général.",
    liveStreetStart: "Mode rue.",
    liveCookingStart: "Mode cuisine.",
    snapshotReadStart: "Mode lecture.",
    futurePrepStart: "Préparation.",
    audioPlayerStart: "Lecteur audio.",
    glaucomaSimStart: "Simulation de Glaucome.",
    errorMic: "Erreur micro.",
    errorCamera: "Erreur caméra.",
    processing: "Traitement...",
    listening: "Écoute...",
    thinking: "Réflexion...",
    back: "Retour",
    audioTitle: "Audio",
    audioNews: "Actualités",
    audioBook: "Livre audio",
    audioRadio: "Radio",
    playing: "Lecture",
    paused: "Pause",
    simStage1: "Stade 1 : Perte légère de la vision périphérique.",
    simStage2: "Stade 2 : Rétrécissement de la vision.",
    simStage3: "Stade 3 : Vision tubulaire.",
    simStage4: "Stade 4 : Vision centrale uniquement.",
    simNormal: "Vision normale.",
    waitingPhrases: [
        "Jouons avec les mots... Pomme... Éléphant... Tigre...",
        "Prenez une grande respiration...",
        "J'analyse l'image avec attention.",
        "Le saviez-vous ? Cligner des yeux hydrate la cornée.",
        "Un instant s'il vous plaît..."
    ]
  }
};

export const getSystemPrompt = (lang: Language, mode: 'LIVE' | 'SNAPSHOT' | 'FUTURE', variant: LiveModeVariant = 'general'): string => {
  const prompts = {
    LIVE: {
      general: {
        en: "You are a visual assistant. Speak naturally. Describe surroundings.",
        ja: "あなたは視覚アシスタントです。自然に話してください。周囲を説明してください。",
        es: "Eres un asistente visual. Describe el entorno.",
        zh: "你是视觉助手。描述周围。",
        fr: "Vous êtes assistant visuel. Décrivez l'environnement."
      },
      street: {
        en: "CRITICAL: You are a walking guide for a blind person. LATENCY MATTERS. Keep sentences VERY SHORT. Immediately warn of cars, bikes, red lights, and steps. Use clock face directions (e.g., 'Car at 2 o'clock').",
        ja: "重要：あなたは視覚障害者の歩行ガイドです。命に関わります。極めて短い言葉で話してください。「信号赤」「右から自転車」「段差あり」など、危険を最優先で、即座に伝えてください。挨拶は不要です。",
        es: "CRÍTICO: Guía de caminata. Frases MUY CORTAS. Advierte coches y semáforos inmediatamente.",
        zh: "关键：步行向导。句子要非常短。立即警告车辆和红绿灯。",
        fr: "CRITIQUE : Guide de marche. Phrases TRÈS COURTES. Avertissez immédiatement des dangers."
      },
      cooking: {
        en: "You are a cooking assistant. Watch for boiling water, steam, knife safety, and identifying ingredients. Read labels if shown.",
        ja: "あなたは料理アシスタントです。包丁の手元、鍋の吹きこぼれ、火の元を注意深く見てください。調味料のラベルが見えたら中身を読み上げてください。",
        es: "Asistente de cocina. Cuidado con el fuego y los cuchillos.",
        zh: "烹饪助手。注意沸水和刀具安全。",
        fr: "Assistant cuisine. Attention à l'eau bouillante et aux couteaux."
      }
    },
    SNAPSHOT: {
      en: "Describe this image for a visually impaired user. If text, read it fully (especially expiration dates, prices). If object, describe details.",
      ja: "視覚障害者のために画像を説明してください。文字（特に賞味期限、成分、価格）は正確に読み上げてください。商品の場合はそれが何か具体的に教えてください。",
      es: "Lee el texto completo, especialmente fechas de caducidad y precios.",
      zh: "朗读文字，特别是保质期和价格。",
      fr: "Lisez tout le texte, surtout les dates d'expiration et les prix."
    },
    FUTURE: {
      en: "You are an empathetic counselor helping someone prepare for vision loss. Provide practical life hacks (organizing home, audio devices) and emotional support.",
      ja: "あなたは視力を失う不安を持つ人のカウンセラーです。家の中の整理整頓、音声デバイスの活用法など、生活の実用的なアドバイスと、心のケアを提供してください。",
      es: "Consejero empático. Da consejos prácticos para la pérdida de visión.",
      zh: "富有同情心的咨询师。提供生活建议和情感支持。",
      fr: "Conseiller empathique. Donnez des conseils pratiques et du soutien."
    }
  };

  if (mode === 'LIVE') {
    return prompts.LIVE[variant][lang] || prompts.LIVE[variant]['en'];
  }
  return prompts[mode][lang] || prompts[mode]['en'];
};