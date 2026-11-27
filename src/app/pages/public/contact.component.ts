import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { ChIconComponent } from '../../components/ch/ch-icon.component';
import { FormFieldComponent } from '../../components/ui/form-field.component';
import { usePageTitle } from '../../core/page-title';
import { UiService } from '../../core/services/ui.service';
import { pluralKey } from '../../core/plural';

const CHANNELS = [
  { icon: 'mail', key: 'email', value: 'oi@elo.app' },
  { icon: 'phone', key: 'phone', value: '+55 11 4003-2210' },
  { icon: 'map-pin', key: 'address', value: 'Rua Tabapuã, 145 — São Paulo, SP' },
  { icon: 'clock', key: 'hours', value: null },
];

const SUBJECTS = ['vendas', 'suporte', 'parceria', 'imprensa'];

@Component({
  selector: 'app-contact-page',
  standalone: true,
  imports: [ReactiveFormsModule, TranslocoModule, ChIconComponent, FormFieldComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:py-16 lg:px-8" *transloco="let t">
      <header class="max-w-2xl">
        <p class="text-sm font-semibold uppercase tracking-wider text-brand-500">{{ t('contact.eyebrow') }}</p>
        <h1 class="mt-2 font-bold text-heading text-title-sm sm:text-title-md">{{ t('contact.title') }}</h1>
        <p class="mt-3 text-muted">{{ t('contact.subtitle') }}</p>
      </header>

      <div class="mt-10 grid gap-8 lg:grid-cols-5">
        <div class="lg:col-span-3">
          <div class="surface-card rounded-2xl border p-6 shadow-theme-sm md:p-8">
            <form [formGroup]="form" (ngSubmit)="submit()" class="space-y-5">
              <div class="grid gap-5 sm:grid-cols-2">
                <app-form-field
                  name="name"
                  [control]="form.controls.name"
                  [label]="t('contact.form.name')"
                  placeholder="Marina Alencar"
                  [errorText]="t('validation.required')"
                />
                <app-form-field
                  name="email"
                  [control]="form.controls.email"
                  [label]="t('contact.form.email')"
                  type="email"
                  placeholder="marina@empresa.com"
                  [errorText]="emailError(t)"
                />
              </div>
              <div class="grid gap-5 sm:grid-cols-2">
                <app-form-field
                  name="company"
                  [control]="form.controls.company"
                  [label]="t('contact.form.company')"
                  placeholder="Vega Logística"
                />
                <app-form-field
                  name="teamSize"
                  [control]="form.controls.teamSize"
                  [label]="t('contact.form.teamSize')"
                  control-type="select"
                >
                  <option value="">{{ t('contact.form.select') }}</option>
                  <option value="1-10">1–10</option>
                  <option value="11-50">11–50</option>
                  <option value="51-200">51–200</option>
                  <option value="200+">200+</option>
                </app-form-field>
              </div>
              <app-form-field
                name="subject"
                [control]="form.controls.subject"
                [label]="t('contact.form.subject')"
                control-type="select"
                [errorText]="t('validation.required')"
              >
                <option value="">{{ t('contact.form.select') }}</option>
                @for (subject of subjects; track subject) {
                  <option [value]="subject">{{ t('contact.subjects.' + subject) }}</option>
                }
              </app-form-field>
              <app-form-field
                name="message"
                [control]="form.controls.message"
                [label]="t('contact.form.message')"
                control-type="textarea"
                [rows]="5"
                [placeholder]="t('contact.form.messagePlaceholder')"
                [errorText]="messageError(t)"
              />
              <label class="flex items-start gap-2.5 text-sm text-body">
                <input
                  type="checkbox"
                  formControlName="terms"
                  class="mt-0.5 h-4 w-4 rounded border-themed accent-brand-500"
                />
                <span>{{ t('contact.form.terms') }}</span>
              </label>
              @if (form.controls.terms.invalid && form.controls.terms.touched) {
                <p class="text-xs text-error-500">{{ t('validation.terms') }}</p>
              }
              <button
                type="submit"
                class="inline-flex h-12 items-center gap-2 rounded-xl bg-brand-500 px-6 text-sm font-medium text-white transition hover:bg-brand-600 disabled:opacity-60"
              >
                {{ t('contact.form.submit') }}
                <app-ch-icon name="send" [size]="17" />
              </button>
            </form>
          </div>
        </div>

        <aside class="space-y-4 lg:col-span-2">
          @for (channel of channels; track channel.key) {
            <div class="surface-card flex gap-4 rounded-2xl border p-5">
              <span
                class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/15"
              >
                <app-ch-icon [name]="channel.icon" [size]="20" />
              </span>
              <div class="min-w-0">
                <p class="text-xs uppercase tracking-wider text-muted">{{ t('contact.channels.' + channel.key) }}</p>
                <p class="mt-1 text-sm font-medium text-heading">{{ channel.value ?? t('contact.hoursValue') }}</p>
              </div>
            </div>
          }

          <div class="rounded-2xl border border-themed bg-brand-25 p-5 dark:bg-brand-500/10">
            <h2 class="text-sm font-semibold text-heading">{{ t('contact.statusTitle') }}</h2>
            <p class="mt-1.5 text-sm text-muted">{{ t('contact.statusDesc') }}</p>
            <p class="mt-3 flex items-center gap-2 text-sm font-medium text-success-600 dark:text-success-500">
              <span class="h-2 w-2 rounded-full bg-success-500"></span>
              {{ t('contact.statusOk') }}
            </p>
          </div>
        </aside>
      </div>
    </div>
  `,
})
export class ContactPageComponent {
  private fb = inject(FormBuilder);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);

  protected readonly channels = CHANNELS;
  protected readonly subjects = SUBJECTS;

  readonly form = this.fb.nonNullable.group({
    name: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    company: [''],
    teamSize: [''],
    subject: ['', Validators.required],
    message: ['', [Validators.required, Validators.minLength(10)]],
    terms: [false, Validators.requiredTrue],
  });

  constructor() {
    usePageTitle('nav.contact');
  }

  emailError(t: (key: string) => string) {
    return this.form.controls.email.hasError('email') ? t('validation.email') : t('validation.required');
  }

  messageError(t: (key: string, params?: object) => string) {
    return this.form.controls.message.hasError('minlength')
      ? t(pluralKey('validation.min', 10), { count: 10 })
      : t('validation.required');
  }

  submit() {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    this.ui.notifySuccess(this.transloco.translate('contact.success'));
    this.form.reset({
      name: '',
      email: '',
      company: '',
      teamSize: '',
      subject: '',
      message: '',
      terms: false,
    });
  }
}
