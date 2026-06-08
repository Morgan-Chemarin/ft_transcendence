
generator client {
  provider = "prisma-client-js"
  output   = "../generated/prisma"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

model User {
  id               Int       @id @default(autoincrement())
  username         String    @unique
  email            String?   @unique  // nullable : effacé lors de l'anonymisation RGPD
  passwordHash     String?
  avatarUrl        String?
  isOnline         Boolean   @default(false)
  anonymized       Boolean   @default(false)    // RGPD : droit à l'oubli
  gdprConsentAt    DateTime?                     // timestamp d'acceptation Privacy Policy
  twoFactorSecret  String?                       // 2FA TOTP (null = désactivé)
  twoFactorEnabled Boolean   @default(false)
  createdAt        DateTime  @default(now())

  gamesAsWhite  Game[]           @relation("WhitePlayer")
  gamesAsBlack  Game[]           @relation("BlackPlayer")
  sentMessages  Message[]        @relation("Sender")
  friendsSent   Friendship[]     @relation("Requester")
  friendsRecv   Friendship[]     @relation("Receiver")
  refreshTokens RefreshToken[]
  eloHistory    EloHistory[]
  achievements  UserAchievement[]
  dataRequests  DataRequest[]
}

model RefreshToken {
  id        Int      @id @default(autoincrement())
  tokenHash String   @unique  // stocker le hash, jamais le token brut
  userId    Int
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  expiresAt DateTime
  createdAt DateTime @default(now())
}

model Game {
  id           Int      @id @default(autoincrement())
  whiteId      Int
  white        User     @relation("WhitePlayer", fields: [whiteId], references: [id])
  blackId      Int?                                // null = vs IA
  black        User?    @relation("BlackPlayer", fields: [blackId], references: [id])
  result       String                              // "white_win" | "black_win" | "draw" | "ai_win"
  pgn          String?
  durationSecs Int?
  isVsAi       Boolean  @default(false)
  createdAt    DateTime @default(now())

  eloHistory EloHistory[]
}

model EloHistory {
  id        Int      @id @default(autoincrement())
  userId    Int
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  gameId    Int
  game      Game     @relation(fields: [gameId], references: [id])
  eloBefore Int
  eloAfter  Int
  createdAt DateTime @default(now())
}

model Message {
  id         Int      @id @default(autoincrement())
  senderId   Int
  sender     User     @relation("Sender", fields: [senderId], references: [id], onDelete: Cascade)
  content    String
  roomId     String?                               // null = DM
  receiverId Int?
  createdAt  DateTime @default(now())
}

model Friendship {
  id          Int    @id @default(autoincrement())
  requesterId Int
  requester   User   @relation("Requester", fields: [requesterId], references: [id], onDelete: Cascade)
  receiverId  Int
  receiver    User   @relation("Receiver", fields: [receiverId], references: [id], onDelete: Cascade)
  status      String // "pending" | "accepted"
}

model Achievement {
  id          Int    @id @default(autoincrement())
  key         String @unique // "first_win", "win_streak_5", etc.
  label       String
  description String?

  users UserAchievement[]
}

model UserAchievement {
  id            Int         @id @default(autoincrement())
  userId        Int
  user          User        @relation(fields: [userId], references: [id], onDelete: Cascade)
  achievementId Int
  achievement   Achievement @relation(fields: [achievementId], references: [id])
  unlockedAt    DateTime    @default(now())

  @@unique([userId, achievementId]) // un user ne peut pas débloquer le même achievement 2 fois
}

model DataRequest {
  id          Int       @id @default(autoincrement())
  userId      Int
  user        User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  type        String    // "export" | "deletion"
  status      String    @default("pending") // "pending" | "completed"
  createdAt   DateTime  @default(now())
  completedAt DateTime?
}
