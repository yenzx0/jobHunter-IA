export const localTestJobsHtml = `
<!doctype html>
<html lang="pt-BR">
  <head><meta charset="utf-8"><title>JobHunter - vagas locais de teste</title></head>
  <body>
    <main>
      <article class="job" data-id="frontend-junior">
        <h2>Desenvolvedor Front-end Júnior</h2>
        <p class="company">Aurora Tecnologia</p>
        <p class="location">São Paulo - SP</p>
        <p class="work-model">Híbrido</p>
        <p class="employment-type">CLT</p>
        <time datetime="2026-07-27">27/07/2026</time>
        <div class="description">
          Desenvolvimento de interfaces com Vue 3, TypeScript, HTML e CSS.
          Conhecimentos de Git, APIs REST, testes e trabalho em equipe.
        </div>
      </article>
      <article class="job" data-id="support-analyst">
        <h2>Analista de Suporte Técnico</h2>
        <p class="company">Nuvem Serviços</p>
        <p class="location">Remoto - Brasil</p>
        <p class="work-model">Remoto</p>
        <p class="employment-type">CLT</p>
        <time datetime="2026-07-26">26/07/2026</time>
        <div class="description">
          Atendimento de chamados, troubleshooting, Windows, Active Directory,
          redes TCP/IP, gestão de incidentes e cumprimento de SLAs.
        </div>
      </article>
      <article
        class="job"
        data-id="protected-form"
        data-captcha="true"
        data-authentication="true"
      >
        <h2>Desenvolvedor Web Júnior</h2>
        <p class="company">Portal Protegido</p>
        <p class="location">São Paulo - SP</p>
        <p class="work-model">Presencial</p>
        <p class="employment-type">PJ</p>
        <time datetime="2026-07-25">25/07/2026</time>
        <div class="description">
          Desenvolvimento web com JavaScript, Node.js e SQL.
          O formulário de demonstração exige autenticação e CAPTCHA.
        </div>
      </article>
    </main>
  </body>
</html>
`

export const localTestApplicationHtml = `
<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="utf-8">
    <title>JobHunter - candidatura local de teste</title>
    <style>
      body { font-family: sans-serif; max-width: 720px; margin: 40px auto; }
      form { display: none; gap: 14px; }
      form.visible { display: grid; }
      label, fieldset { display: grid; gap: 6px; }
      input, select, textarea, button { padding: 10px; }
    </style>
  </head>
  <body>
    <main>
      <h1>Desenvolvedor Front-end Júnior</h1>
      <button data-jobhunter-apply type="button">Candidatar</button>

      <form id="personal-form">
        <label for="candidate-name">Nome completo</label>
        <input id="candidate-name" name="candidateName" autocomplete="name" required>

        <label for="candidate-email">E-mail</label>
        <input id="candidate-email" name="email" type="email" required>

        <label for="candidate-phone">Celular com DDD</label>
        <input id="candidate-phone" name="mobilePhone" type="tel" required>

        <label for="candidate-state">Estado</label>
        <select id="candidate-state" name="state" required>
          <option value="">Selecione</option>
          <option value="SP">São Paulo - SP</option>
          <option value="RJ">Rio de Janeiro - RJ</option>
        </select>

        <label for="candidate-message">Carta de apresentação</label>
        <textarea id="candidate-message" name="coverLetter" required></textarea>

        <button type="submit">Continuar</button>
      </form>

      <form id="review-form">
        <label for="candidate-availability">Qual é a sua disponibilidade para início?</label>
        <input id="candidate-availability" name="availability" required>

        <fieldset>
          <legend>Qual modalidade de trabalho você prefere?</legend>
          <label><input type="radio" name="workModel" value="Remoto" required> Remoto</label>
          <label><input type="radio" name="workModel" value="Híbrido" required> Híbrido</label>
        </fieldset>

        <label>
          <input id="candidate-confirmation" name="confirmation" type="checkbox" required>
          Confirmo que as informações profissionais são verdadeiras
        </label>

        <label for="candidate-resume">Currículo em PDF</label>
        <input id="candidate-resume" name="resume" type="file" accept="application/pdf" required>

        <button type="submit">Enviar candidatura</button>
      </form>
      <p role="status" hidden></p>
    </main>
    <script>
      const personalForm = document.querySelector('#personal-form')
      const reviewForm = document.querySelector('#review-form')
      document.querySelector('[data-jobhunter-apply]').addEventListener('click', () => {
        personalForm.classList.add('visible')
      })
      personalForm.addEventListener('submit', (event) => {
        event.preventDefault()
        personalForm.classList.remove('visible')
        reviewForm.classList.add('visible')
      })
      reviewForm.addEventListener('submit', (event) => {
        event.preventDefault()
        const status = document.querySelector('[role="status"]')
        status.textContent = 'Candidatura enviada com sucesso'
        status.hidden = false
      })
    </script>
  </body>
</html>
`

