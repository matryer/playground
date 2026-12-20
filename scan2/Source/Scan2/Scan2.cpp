#include "Scan2.h"
#include "Mission.h"
static recon::Mission match;
#include "Engine/Canvas.h"
#include "GameFramework/PlayerController.h"
#include "ImageUtils.h"
IMPLEMENT_PRIMARY_GAME_MODULE(FDefaultGameModuleImpl, Scan2, "Scan2");
AScan2GameMode::AScan2GameMode() {
  HUDClass = AScan2HUD::StaticClass();
  DefaultPawnClass = nullptr;
}
void AScan2HUD::BeginPlay() {
  Super::BeginPlay();
  match.reset(FPlatformTime::Cycles());
  PlayerOwner->bShowMouseCursor = true;
  Terrain = FImageUtils::ImportFileAsTexture2D(FPaths::ProjectDir() /
                                               TEXT("Web/field.jpg"));
  Units = FImageUtils::ImportFileAsTexture2D(FPaths::ProjectDir() /
                                             TEXT("Web/units.png"));
}
void AScan2HUD::DrawHUD() {
  Super::DrawHUD();
  if (!Terrain || !Units)
    return;
  auto &m = match;
  if (!m.elapsed)
    PlayerOwner->SetInputMode(FInputModeGameAndUI());
  auto key = [&](FKey k) { return PlayerOwner->WasInputKeyJustPressed(k); };
  if (!m.elapsed || key(EKeys::R))
    m.reset(FPlatformTime::Cycles());
  m.step(FMath::Min(.05f, GetWorld()->GetDeltaSeconds()));
  float size = FMath::Min(Canvas->SizeX, Canvas->SizeY), s = size / 1800.f,
        left = (Canvas->SizeX - size) / 2;
  auto X = [&](float x) { return left + x * s; };
  DrawTextureSimple(Terrain, left, 0, size / Terrain->GetSizeX());
  for (int y = 0; y < 180; y++)
    for (int x = 0; x < 180;) {
      int state = m.cells[y][x], end = x + 1;
      while (end < 180 && m.cells[y][end] == state)
        end++;
      if (state != 1)
        DrawRect(state ? FLinearColor(0, .6, .4, .3)
                       : FLinearColor(0, .02, .04, .77),
                 X(x * 10), y * 10 * s, (end - x) * 10 * s, 10 * s);
      x = end;
    }
  auto label = [&](recon::Point p, FString str, FLinearColor c) {
    DrawText(str, c, X(p.x) - 15, p.y * s - 28, nullptr, 1.2f);
  };
  auto sprite = [&](recon::Point p, int n, float w, float angle) {
    w *= s;
    DrawTexture(Units, X(p.x) - w / 2, p.y * s - w / 2, w, w, (n % 2) * .5f,
                (n / 2) * .5f, .5, .5, FLinearColor::White, BLEND_Translucent,
                1, false, angle * 57.296f, FVector2D(.5, .5));
  };
  label(recon::base[0], TEXT("BASE"), FLinearColor::Yellow);
  label(recon::base[1], TEXT("RIVAL"), FLinearColor::Red);
  if (m.carrier == -1)
    label(m.usb, TEXT("USB"), FLinearColor::Yellow);
  float mx = 0, my = 0;
  bool click = PlayerOwner->GetMousePosition(mx, my) &&
               key(EKeys::LeftMouseButton) && mx >= left && mx <= left + size &&
               my < size;
  recon::Point pos{(mx - left) / s, my / s};
  FKey keys[] = {EKeys::One, EKeys::Two, EKeys::Three, EKeys::Four};
  for (int i = 0; i < 4; i++) {
    if (key(keys[i]) ||
        (click && m.a[i].ride < 0 && !m.a[i].dead && pos.dist(m.a[i].p) < 25)) {
      Selected = i;
      click = false;
    }
  }
  for (int j = 0; j < 12; j++) {
    auto &v = m.v[j];
    if (v.armor <= 0 || !m.visible(v.p))
      continue;
    int k = m.pilot(j);
    sprite(v.p, v.kind, v.kind ? 76 : 115, k < 0 ? 0 : m.a[k].angle);
    if (click && pos.dist(v.p) < 44) {
      m.order(Selected, 0, v.p, j);
      click = false;
    }
  }
  if (click)
    m.order(Selected, 0, pos);
  if (key(EKeys::SpaceBar))
    m.order(Selected, 1);
  if (key(EKeys::E))
    m.order(Selected, 2);
  for (int i = 0; i < 8; i++) {
    auto &u = m.a[i];
    if (u.dead || (i >= 4 && !m.visible(u.p)))
      continue;
    if (u.ride < 0)
      sprite(u.p, 3, 39, u.angle);
    label(u.p,
          FString::Printf(TEXT("%d %s%s"), i + 1,
                          i == m.carrier ? TEXT("USB") : TEXT(""),
                          u.scan ? TEXT("Scanning") : TEXT("")),
          i == Selected ? FLinearColor::Yellow
          : i < 4       ? FLinearColor::White
                        : FLinearColor::Red);
  }
  DrawRect(FLinearColor::Black, 0, 0, left, size);
  DrawText(TEXT("SCAN 2\n\n1-4  Select\nClick  Move / board\nSpace  Scan\nE  "
                "Exit\nR  Restart\n\nRecover the USB\nand return to base."),
           FLinearColor::White, 10, 15);
  for (int i = 0; i < 4; i++)
    DrawText(FString::Printf(TEXT("%d  %.0f HP  %s%.0f"), i + 1, m.a[i].hp,
                             m.a[i].dead ? TEXT("ETA ") : TEXT("Kit "),
                             m.a[i].dead ? m.a[i].dead : float(m.a[i].perks)),
             i == Selected ? FLinearColor::Yellow : FLinearColor::White, 10,
             230 + 26 * i);
  if (m.winner)
    DrawText(m.winner == 1 ? TEXT("USB EXTRACTED") : TEXT("RIVALS WON"),
             FLinearColor::Yellow, left + size * .3, size * .45, nullptr, 3);
}
