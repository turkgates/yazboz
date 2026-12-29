export type GameRulesKey =
  | 'cezali_okey'
  | 'sayili_okey'
  | 'yuzbir_okey'
  | 'bankolu_cezali_okey'
  | 'pisti'
  | 'king'
  | 'batak'

export interface GameRuleSection {
  title: string
  content: string | string[]
}

export interface GameRules {
  title: string
  description: string
  sections: GameRuleSection[]
}

export const GAME_RULES: Record<GameRulesKey, GameRules> = {
  cezali_okey: {
    title: 'Cezalı Okey',
    description: 'Elindeki ceza taşlarına göre çarpan uygulanır.',
    sections: [
      {
        title: 'Amaç',
        content: 'Elindeki taşları bitirerek en az ceza almak.',
      },
      {
        title: 'Renk çarpanları',
        content: [
          'Siyah → ×5',
          'Kırmızı → ×4',
          'Sarı → ×3',
          'Yeşil → ×2',
        ],
      },
      {
        title: 'Biten oyuncu',
        content: [
          'Normal bitti → Renk bonusu düşer (Siyah -50)',
          'Okey attı → 10 katı düşer (Siyah -500)',
          'Çiftten bitti → 10 katı düşer (Siyah -500)',
          'Çiftten + Okey → 20 katı düşer (Siyah -1000)',
        ],
      },
      {
        title: 'Bitmeyen oyuncu',
        content: [
          'Elindeki puan × renk çarpanı',
          'Okey atıldıysa × 2 katı',
          'Çiftten bittiyse × 2 katı',
          'İkisi birden → × 4 katı',
          'Çifte gidiyordu ama bitemedi → elindeki puan önce × 2, sonra çarpanlar',
        ],
      },
      {
        title: 'Okeyi yakma',
        content: [
          'Okeye dönerken başkası normal bitti → Siyah +500',
          'Okeye dönerken başkası okey attı → Siyah +1000',
          'Okeye dönerken çiftten okey atıldı → Siyah +1500',
        ],
      },
      {
        title: 'Sahte Okey',
        content: [
          'Renk çarpanından bağımsız, sabit ×10',
          'Normal sahte okey → Biten -100, Rakip ×10',
          'Sahte okey + Okey → Biten -1000, Rakip ×20',
          'Çiftten sahte okey → Biten -2000, Rakip ×40',
        ],
      },
      {
        title: 'Eşli oyun',
        content: 'Her oyuncunun cezası ayrı yazılır, eşlerin toplamı yazboza geçer. Biten oyuncunun eşi de elindekini yazar.',
      },
      {
        title: 'Oyun sonu',
        content: '11 el (ayarlanabilir) sonunda en az ceza alan kazanır.',
      },
    ],
  },

  sayili_okey: {
    title: 'Sayılı Okey',
    description: 'Belirli sayıdan başlanır, sıfıra ilk düşen kazanır.',
    sections: [
      {
        title: 'Amaç',
        content: 'Başlangıç sayısını (21) sıfıra indirmek. İlk sıfıra düşen kazanır.',
      },
      {
        title: 'Puan düşme',
        content: [
          'Normal bitti → -2',
          'Okey attı → -4',
          'Çiftten bitti → -4',
          'Çiftten + Okey → -8',
        ],
      },
      {
        title: 'Gösterge',
        content: [
          'Elinde gösterge taşı varsa gösterge butonuna bas',
          'Anında 1 sayı düşer',
          'Her elde sadece 1 kez yapılabilir',
          '1 sayı kalmışken gösterge yapılamaz',
        ],
      },
      {
        title: 'Önemli kural',
        content: 'Sayısı 0 veya altına düşen oyuncu kazanır. Diğerleri mevcut sayılarına göre sıralanır.',
      },
      {
        title: 'Oyun sonu',
        content: 'Bir oyuncunun sayısı 0\'a düşünce oyun biter. Manuel "Oyunu Bitir" butonu ile de sonlandırılabilir.',
      },
    ],
  },

  yuzbir_okey: {
    title: '101 Okey',
    description: 'Her el ceza yazılır. Eller bitince toplamı en düşük olan kazanır.',
    sections: [
      {
        title: 'El açma',
        content: [
          'Yere inmek için perlerin toplamı en az 101 olmalı',
          'Ya da en az 5 çiftle açılır',
          'Çift açan oyuncu artık per açamaz',
          'Dört oyuncu da çift açarsa el iptal olur, yeniden dağıtılır',
        ],
      },
      {
        title: 'Biten oyuncu',
        content: [
          'Normal bitti → -101',
          'Okey atarak bitti → -202',
          'Çiftten bitti → -202',
          'Elden bitti (hiç açmadan, tek seferde) → -202',
          'Çiftten ya da elden, üstüne okey atarak → -404',
        ],
      },
      {
        title: 'Bitemeyen oyuncu',
        content: [
          'Hiç açmadı → +202',
          'Açtı → elinde kalan taşların toplamı',
          'Çift açtı → elinde kalanların 2 katı',
          'Biri okey atarak, çiftten ya da elden bittiyse bu cezalar × 2',
          'İkisi birden olduysa × 4 (hiç açmayan +808)',
          'Elinde okey kaldı → okey başına +101 (katlanmaz)',
        ],
      },
      {
        title: 'El içinde yazılan 101',
        content: [
          'Yanlış açma',
          'İşlek taş atma (yerdeki bir pere işlenebilen taş)',
          'Bitirmeden okey atma',
          'Yandan taş alıp açamama',
          'Bu cezalar katlanmaz, biten oyuncuda da kalır',
        ],
      },
      {
        title: 'Eşli oyun',
        content: [
          'Herkesin cezası ayrı hesaplanır, eşlerin toplamı yazboza yazılır',
          'Eşin biterse elindeki ceza silinir; el içinde aldığın 101 cezaları kalır',
        ],
      },
      {
        title: 'Katlamalı',
        content: [
          'Aynı elde sonra açan, öncekinden en az 1 fazlasıyla açar',
          'Örnek: ilk açan 110 ile açtıysa sonraki en az 111 ile açar',
          'Çift açmada bir önceki açandan 1 çift fazla gerekir',
          'Her yeni elde baraj 101 puana ve 5 çifte döner',
        ],
      },
      {
        title: 'Kimse bitmezse',
        content: 'Taşlar bittiyse açanlar elindekini, açmayanlar 202 yazar.',
      },
    ],
  },

  bankolu_cezali_okey: {
    title: 'Bankolu Cezalı Okey',
    description: '11 elde en az 1 banko zorunlu. Bankocu biter ise çarpanlar 2 katına çıkar.',
    sections: [
      {
        title: 'Banko nedir?',
        content: [
          'Taşlar dağıtılmadan önce banko denir',
          'Her oyuncu 11 elde en az 1 kez banko demek zorunda',
          '10 el banko denmezse son el otomatik banko',
          'Birden fazla oyuncu aynı elde banko diyebilir',
        ],
      },
      {
        title: 'Bankocu biter',
        content: [
          'Normal: -100 (2 katı düşer)',
          'Okey/Çiftten: -200',
          'Çiftten+Okey: -400',
          'Rakip cezası 2 katına çıkar',
        ],
      },
      {
        title: 'Bankocu bitemez',
        content: [
          'Rakiplere kıyasla 2 katı ceza alır',
          'Siyah normal el: puan × 10',
        ],
      },
      {
        title: 'Çifte giden rakip',
        content: 'Çifte gidiyordu ama bitemediyse elindeki puan önce × 2, sonra çarpanlar uygulanır.',
      },
      {
        title: 'Sahte Okey',
        content: [
          'Sahte okey açan: +100 sabit ceza',
          'Sahte okey açan biter: 0 puan',
          'Sahte okey açan okey atar: -100',
          'Sahte okeyle biten: -100, okey atarsa -200',
          'Sahte okey renk çarpanından bağımsız ×10',
        ],
      },
      {
        title: 'Okeyi yakma',
        content: [
          'Normal biter: +100',
          'Okey atar: +200',
          'Sahte okey + biri biter: +200',
          'Bankocu okey atar: +400',
          'Bankocu okey + yakan bankocu: +800',
        ],
      },
    ],
  },
  pisti: {
    title: 'Pişti',
    description: 'Ortadaki kartları toplayıp puan biriktirirsin.',
    sections: [
      {
        title: 'Amaç',
        content: 'Hedef puana ilk ulaşan kazanır. Aynı elde iki kişi ulaşırsa puanı yüksek olan kazanır.',
      },
      {
        title: 'Kart puanları',
        content: [
          'En çok kart toplayan: 3 (eşitse kimse yazmaz)',
          'Karo 10: 3',
          'Sinek 2: 2',
          'Her as: 1',
          'Her vale: 1',
        ],
      },
      {
        title: 'Pişti',
        content: [
          'Ortada tek kart varken aynısıyla almak: 10',
          'Ortadaki tek valeyi valeyle almak: 20',
        ],
      },
      {
        title: 'Yazboza girerken',
        content: 'Oyuncuya dokun, topladıklarını işaretle. Puanı uygulama hesaplar.',
      },
    ],
  },
  king: {
    title: 'King',
    description: 'Dört kişi, 20 el. Her elin türünü sırası gelen seçer.',
    sections: [
      {
        title: 'Amaç',
        content: '20 elin sonunda en çok puanı olan kazanır.',
      },
      {
        title: 'Ceza elleri',
        content: [
          'El almaz: aldığın her el -50',
          'Kupa almaz: her kupa -30',
          'Erkek almaz: her papaz ve vale -60',
          'Kız almaz: her kız -100',
          'Rıfkı: kupa papazını alan -320',
          'Son iki: son iki elin her biri -180',
        ],
      },
      {
        title: 'Koz elleri',
        content: 'Seçen kozu söyler, alınan her el +50 yazar.',
      },
      {
        title: 'Kaç kez oynanır?',
        content: [
          'Her ceza en fazla 2 kez, toplam 12 el',
          'Koz toplam 8 el',
          'Her oyuncu 3 ceza ve 2 koz seçer',
        ],
      },
    ],
  },
  batak: {
    title: 'Batak',
    description: 'Kaç el alacağını söylersin, sözünü tutarsan yazarsın.',
    sections: [
      {
        title: 'İhaleli',
        content: [
          'En yüksek sayıyı söyleyen ihaleyi alır ve kozu seçer',
          'Dediği kadar ya da daha çok alırsa dediği kadar yazar',
          'Alamazsa dediği kadar eksi yazar',
          'Ötekiler aldığı el kadar yazar',
          'Hiç el alamayan, ihale kadar eksi yazar',
        ],
      },
      {
        title: 'Eşli',
        content: 'Eşlerin aldığı eller toplanır, puan takıma yazılır.',
      },
      {
        title: 'Koz maça',
        content: 'Koz hep maçadır. Herkes kaç el alacağını söyler: tutan dediği kadar, tutamayan dediği kadar eksi yazar.',
      },
      {
        title: 'Kazanan',
        content: 'Oyun bitince en çok puanı olan kazanır.',
      },
    ],
  },
}

export function toRulesKey(gameType: string): GameRulesKey | null {
  if (gameType === 'cezali_okey' || gameType === 'cezali_esli') return 'cezali_okey'
  if (gameType === 'sayili_okey') return 'sayili_okey'
  if (gameType === '101_okey') return 'yuzbir_okey'
  if (gameType === 'bankolu_cezali_okey') return 'bankolu_cezali_okey'
  if (gameType === 'pisti' || gameType === 'king' || gameType === 'batak') return gameType
  return null
}
