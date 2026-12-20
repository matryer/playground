#pragma once
#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "GameFramework/HUD.h"
#include "Scan2.generated.h"

UCLASS()
class AScan2GameMode : public AGameModeBase {
  GENERATED_BODY()
public:
  AScan2GameMode();
};
UCLASS()
class AScan2HUD : public AHUD {
  GENERATED_BODY()
public:
  virtual void BeginPlay() override;
  virtual void DrawHUD() override;
  UPROPERTY() TObjectPtr<UTexture2D> Terrain;
  UPROPERTY() TObjectPtr<UTexture2D> Units;
  int Selected = 0;
};
