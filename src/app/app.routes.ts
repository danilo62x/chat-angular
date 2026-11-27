import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  // Autenticação (layout em branco) — casada antes dos shells de layout
  { path: 'login', loadComponent: () => import('./pages/public/login.component').then((m) => m.LoginPageComponent) },
  { path: 'registro', loadComponent: () => import('./pages/public/register.component').then((m) => m.RegisterPageComponent) },

  // Área logada (guardada, layout de 3 colunas)
  {
    path: 'app',
    canActivate: [authGuard],
    loadComponent: () => import('./components/layout/app-layout.component').then((m) => m.AppLayoutComponent),
    children: [
      { path: '', pathMatch: 'full', loadComponent: () => import('./pages/app/conversations.component').then((m) => m.ConversationsPageComponent) },
      { path: 'canal/:slug', loadComponent: () => import('./pages/app/conversations.component').then((m) => m.ConversationsPageComponent) },
      { path: 'dm/:id', loadComponent: () => import('./pages/app/conversations.component').then((m) => m.ConversationsPageComponent) },
      { path: 'threads', loadComponent: () => import('./pages/app/threads.component').then((m) => m.ThreadsPageComponent) },
      { path: 'busca', loadComponent: () => import('./pages/app/search.component').then((m) => m.SearchPageComponent) },
      { path: 'arquivos', loadComponent: () => import('./pages/app/files.component').then((m) => m.FilesPageComponent) },
      { path: 'chamadas', loadComponent: () => import('./pages/app/calls.component').then((m) => m.CallsPageComponent) },
      { path: 'pessoas', loadComponent: () => import('./pages/app/people.component').then((m) => m.PeoplePageComponent) },
      { path: 'configuracoes', loadComponent: () => import('./pages/app/settings.component').then((m) => m.SettingsPageComponent) },
    ],
  },

  // Site público (navbar + footer)
  {
    path: '',
    loadComponent: () => import('./components/layout/public-layout.component').then((m) => m.PublicLayoutComponent),
    children: [
      { path: '', pathMatch: 'full', loadComponent: () => import('./pages/public/home.component').then((m) => m.HomePageComponent) },
      { path: 'recursos', loadComponent: () => import('./pages/public/features.component').then((m) => m.FeaturesPageComponent) },
      { path: 'precos', loadComponent: () => import('./pages/public/pricing.component').then((m) => m.PricingPageComponent) },
      { path: 'sobre', loadComponent: () => import('./pages/public/about.component').then((m) => m.AboutPageComponent) },
      { path: 'contato', loadComponent: () => import('./pages/public/contact.component').then((m) => m.ContactPageComponent) },
    ],
  },

  // 404
  { path: '**', loadComponent: () => import('./pages/app/not-found.component').then((m) => m.NotFoundPageComponent) },
];
