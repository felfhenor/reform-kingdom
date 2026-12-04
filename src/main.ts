import { enableProfiling, isDevMode } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { error, logAddSink } from '@felfhenor/core';
import { electronLogWrite } from '@helpers/engine/electron-log';
import { gamestateSetAutoFreeze } from '@helpers/state-game';

import { AppComponent } from '@/app/app.component';
import { appConfig } from '@/app/app.config';

logAddSink(electronLogWrite);

// Dev-only: a frozen state makes a stray in-place write throw instead of silently skipping slice consumers.
gamestateSetAutoFreeze(isDevMode());

enableProfiling();
bootstrapApplication(AppComponent, appConfig).catch((err) =>
  error('Bootstrap', err),
);
