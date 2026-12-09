/**
 * Centralized 100% Vietnamese UI copy for ARTEMIS / HÀNH TRÌNH ĐÊM GIÁNG SINH.
 * Edit any user-facing string here without touching 3D engine or shader code.
 */
export const VI_LOCALE = {
  pageTitle: 'Artemis · Con Tàu Thâm Không — Hành Trình Đêm Giáng Sinh',

  emblem: {
    eyebrow: 'ARTEMIS / HÀNH TRÌNH ĐÊM GIÁNG SINH',
    title: 'Artemis · Con Tàu Thâm Không',
  },

  topControls: {
    demo916: 'Demo Đạo diễn 9:16',
    demo169: 'Demo Đạo diễn 16:9',
    aspect169: '16:9',
    aspect916: '9:16',
    aspectFull: 'Toàn màn',
    dayMode: 'Ban ngày',
    nightMode: 'Ban đêm',
    lightingKey: 'L',
    freeRoam: 'Tự do',
    freeRoamKey: 'F',
  },

  dock: {
    cabin: 'Khoang tàu',
    zeroG: 'Không trọng lực',
    deepSpace: 'Ngoài vũ trụ',
    wireframe: 'Khung dây',
    wireframeKey: 'E',
    audio: 'Nhạc Noel',
    nextSong: 'Đổi bài',
    reset: 'Đặt lại',
  },

  statusModes: {
    cabin: {
      mode: 'Khoang Tàu',
      hint: 'Nhấn vào khoang để khóa góc nhìn FPS (hoặc kéo chuột) · Hướng tâm ngắm & Nhấn / Space để tương tác · WASD di chuyển',
    },
    cabinLockedHint:
      'Đang khóa góc nhìn FPS · Di chuột xoay đầu · Nhấn chuột / Space tương tác vật ở tâm ngắm · Esc nhả chuột',
    zeroG: {
      mode: 'Không Trọng Lực',
      hint: 'Vật thể đang trôi nổi · Nhấn vào khoang để xoay FPS · Hướng tâm ngắm & Nhấn để tương tác · WASD di chuyển',
    },
    deepSpace: {
      mode: 'Bay Quỹ Đạo',
      hint: 'Kéo chuột xoay quanh tàu · WASD bay · Q / Z nâng hạ độ cao',
    },
    engineering: {
      mode: 'Chế Độ Kỹ Thuật',
      hint: 'Nhấn E để quay lại hiển thị thực',
    },
    director: {
      mode: 'Chế Độ Đạo Diễn',
      hint: 'Nhấn Esc hoặc chạm màn hình để điều khiển tự do',
    },
  },

  hover: {
    openGift: 'Nhấn · Mở hộp quà',
    rewrapGift: 'Nhấn · Gói lại hộp quà',
    openSecretGift: 'Nhấn · Mở hộp quà bí mật',
    extraGifts: 'Nhấn · Nhận lời chúc từ hộp quà Noel',
    foldBlanket: 'Nhấn · Lật góc chăn',
    unfoldBlanket: 'Nhấn · Gấp lại chăn',
    readCard: 'Nhấn · Đọc tấm thiệp ẩn',
    playVinyl: 'Nhấn · Phát đĩa than Noel',
    pauseVinyl: 'Nhấn · Dừng đĩa than',
    playPiano: 'Nhấn · Chơi đàn Piano Giáng sinh',
    pausePiano: 'Nhấn · Dừng đàn Piano',
    openDrawer: 'Nhấn · Mở ngăn kéo',
    closeDrawer: 'Nhấn · Đóng ngăn kéo',
    ringBell: 'Nhấn · Rung chuông Giáng sinh',
    stokeFire: 'Nhấn · Thắp ấm lò sưởi ống khói',
    swingStockings: 'Nhấn · Đung đưa những chiếc vớ Giáng sinh',
    interact: 'Nhấn · Tương tác',
  },

  giftWishes: [
    'Chúc bạn một mùa Giáng sinh an lành và tràn ngập ánh sao ấm áp!',
    'Món quà nhỏ gửi gắm bình an từ quỹ đạo Mặt Trăng Artemis IV.',
    'Mong mọi điều ước đêm Giáng sinh của bạn đều thành hiện thực!',
    'Gửi tặng bạn hơi ấm từ lò sưởi và giai điệu đêm Noel rộn ràng!',
  ],

  toasts: {
    giftOpened: 'Đã mở hộp quà bất ngờ',
    giftRewrapped: 'Đã gói lại hộp quà dưới gốc cây thông',
    secretGiftOpened: 'Đã mở hộp quà bí mật trong ngăn kéo',
    zeroGOn: 'Đã bật chế độ không trọng lực',
    zeroGOff: 'Đã tắt chế độ không trọng lực',
    blanketFolded: 'Đã phát hiện tấm thiệp ẩn',
    blanketUnfolded: 'Đã gấp gọn lại góc chăn',
    spaceEntering: 'Đang bay xuyên cửa sổ ra quỹ đạo không gian',
    cabinReturning: 'Đang quay trở về khoang tàu Artemis',
    cadOn: 'Đã bật chế độ khung dây kỹ thuật CAD',
    cadOff: 'Đã khôi phục hiển thị vật liệu thực',
    dayModeOn: 'Đã chuyển sang Ánh Sáng Ban Ngày rạng rỡ',
    nightModeOn: 'Đã chuyển sang Đêm Giáng Sinh ấm áp',
    drawerOpened: 'Đã mở ngăn kéo bàn làm việc',
    drawerClosed: 'Đã đóng ngăn kéo bàn làm việc',
    vinylPlaying: (title: string) => `Đang phát đĩa than: ${title}`,
    vinylPaused: 'Đã dừng phát đĩa than',
    pianoPlaying: (title: string) => `Đang chơi Piano: ${title}`,
    pianoPaused: 'Đã dừng đàn Piano',
    nextSong: (title: string) => `Đang phát bài hát Noel: ${title}`,
    bellRung: 'Tiếng chuông Giáng sinh ngân vang trong khoang tàu',
    fireStoked: 'Ngọn lửa lò sưởi bùng cháy ấm áp dưới ống khói',
    stockingsSwung: 'Những chiếc vớ Giáng sinh đung đưa vui mắt trên lò sưởi',
    plushHello: 'Phi hành gia nhỏ gửi lời chúc Giáng sinh ấm áp',
    cocoaStirred: 'Hương cacao nóng lan tỏa khắp khoang tàu',
    telemetryPulse: 'Đã đồng bộ dữ liệu quỹ đạo Mặt Trăng · Artemis IV',
    tourStarted916: 'Đang chạy Demo Đạo diễn khung dọc 9:16',
    tourStarted169: 'Đang chạy Demo Đạo diễn khung ngang 16:9',
    tourStopped: 'Đã chuyển về chế độ điều khiển tự do',
    freeRoamReady: 'Đang ở chế độ điều khiển tự do',
    aspectSwitched: (label: string) => `Khung hình xem trước: ${label}`,
    audioMuted: 'Đã tắt nhạc Giáng sinh',
    audioUnmuted: (title: string) => `Đã bật lại nhạc Noel: ${title}`,
    sceneReset: 'Đã đặt lại toàn bộ khung cảnh về trạng thái ban đầu',
  },

  directorCaptions: {
    cabin: 'Toàn cảnh Khoang Tàu Artemis',
    gift: 'Cây Thông & Mở Hộp Quà Bokeh',
    fireplace: 'Lò Sưởi Ống Khói & Vớ Giáng Sinh',
    piano: 'Đàn Piano Đêm Giáng Sinh',
    zeroG: 'Chế Độ Không Trọng Lực',
    bed: 'Lật Góc Chăn · Tấm Thiệp Ẩn',
    space: 'Xuyên Khoang · Ngoại Thất Tàu Vũ Trụ',
    cad: 'Chế Độ Khung Dây Kỹ Thuật CAD',
  },

  hiddenCard: {
    heading: 'Giáng Sinh An Lành',
    body: 'Ước gì có bạn ở đây.',
    signature: '— Từ phi hành đoàn Artemis',
    modalBody:
      '“Ước gì có bạn ở đây. Giữa 384.400 km ánh sao tĩnh lặng, hơi ấm từ ô cửa hướng về Trái Đất luôn tìm đường về nhà.”',
    closeButton: 'Đóng thiệp',
  },
} as const;
