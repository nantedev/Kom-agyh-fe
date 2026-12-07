import { expect, test } from '@playwright/test'

import {
  holdPostRequests,
  signOutViaHeader,
  signUpViaUi,
  uniqueEmail,
} from './support/auth'

test('QA-RM32 : Bouton « Me connecter » désactivé tant que les champs sont vides (aucune requête)', async ({
  page,
}) => {
  let signInRequestCount = 0
  page.on('request', (request) => {
    if (
      request.url().includes('/api/auth/sign-in/email') &&
      request.method() === 'POST'
    ) {
      signInRequestCount += 1
    }
  })

  await page.goto('/signin')

  const submitButton = page.getByRole('button', { name: 'Me connecter' })
  await expect(submitButton).toBeDisabled()

  await page
    .getByLabel('Email', { exact: true })
    .fill(uniqueEmail('qa-202612072219-rm32'))
  await expect(submitButton).toBeDisabled()

  await page.getByLabel('Email', { exact: true }).fill('')
  await page.getByLabel('Mot de passe', { exact: true }).fill('password123')
  await expect(submitButton).toBeDisabled()

  await page
    .getByLabel('Email', { exact: true })
    .fill(uniqueEmail('qa-202612072219-rm32'))
  await expect(submitButton).toBeEnabled()
  expect(signInRequestCount).toBe(0)
})

test("QA-RM33 : Bouton « Créer un compte » désactivé tant qu'un champ requis est vide ou que le prénom ne contient que des espaces", async ({
  page,
}) => {
  let signUpRequestCount = 0
  page.on('request', (request) => {
    if (
      request.url().includes('/api/auth/sign-up/email') &&
      request.method() === 'POST'
    ) {
      signUpRequestCount += 1
    }
  })

  await page.goto('/signup')

  const submitButton = page.getByRole('button', { name: 'Créer un compte' })
  const firstNameInput = page.getByLabel('Prénom*')
  const emailInput = page.getByLabel('Email*')
  const passwordInput = page.getByLabel('Mot de passe*')

  await expect(submitButton).toBeDisabled()

  await firstNameInput.fill('Alice')
  await emailInput.fill(uniqueEmail('qa-202612072219-rm33'))
  await expect(submitButton).toBeDisabled()

  await passwordInput.fill('password123')
  await expect(submitButton).toBeEnabled()

  await firstNameInput.fill('   ')
  await expect(submitButton).toBeDisabled()

  await firstNameInput.fill('Alice')
  await emailInput.fill('')
  await expect(submitButton).toBeDisabled()

  expect(signUpRequestCount).toBe(0)
})

test('QA-RM10-back : Mot de passe > 128 caractères refusé au signup sans création de compte', async ({
  page,
}) => {
  const email = uniqueEmail('qa-202612072219-rm10-max')
  const tooLongPassword = 'a'.repeat(129)

  await page.goto('/signup')
  await page.getByLabel('Prénom*').fill('Alice')
  await page.getByLabel('Email*').fill(email)
  await page.getByLabel('Mot de passe*').fill(tooLongPassword)

  const [signUpResponse] = await Promise.all([
    page.waitForResponse(
      (res) =>
        res.url().includes('/api/auth/sign-up/email') &&
        res.request().method() === 'POST',
    ),
    page.getByRole('button', { name: 'Créer un compte' }).click(),
  ])

  expect(signUpResponse.ok()).toBe(false)
  await expect(page).toHaveURL('/signup')
  await expect(page.getByRole('alert')).toBeVisible()
})

test('QA-RM21 : Unicité email insensible aux espaces autour de l’adresse au signup', async ({
  page,
}) => {
  const email = uniqueEmail('qa-202612072219-rm21')
  const password = 'password123'

  await signUpViaUi(page, { firstName: 'Marc', email, password })
  await signOutViaHeader(page)

  await page.goto('/signup')
  await page.getByLabel('Prénom*').fill('Marc')
  await page.getByLabel('Email*').fill(`  ${email.toUpperCase()}  `)
  await page.getByLabel('Mot de passe*').fill(password)
  await page.getByRole('button', { name: 'Créer un compte' }).click()

  await expect(page).toHaveURL('/signup')
  await expect(
    page.getByText('Un compte avec cet email existe déjà'),
  ).toBeVisible()
})

test("QA-RM16-signup : Envoi d'1 seule requête lors d'un double-clic au /signup", async ({
  page,
}) => {
  const email = uniqueEmail('qa-202612072219-rm16-signup')
  const signUpHold = await holdPostRequests(page, '**/api/auth/sign-up/email')

  await page.goto('/signup')
  await page.getByLabel('Prénom*').fill('Marc')
  await page.getByLabel('Email*').fill(email)
  await page.getByLabel('Mot de passe*').fill('password123')
  await page.getByRole('button', { name: 'Créer un compte' }).dblclick()

  await signUpHold.waitUntilStarted()
  await expect(
    page.getByRole('button', { name: 'Création du compte en cours' }),
  ).toBeDisabled()

  signUpHold.release()
  await expect(page).toHaveURL('/')
  expect(signUpHold.getRequestCount()).toBe(1)
})
