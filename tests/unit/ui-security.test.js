import { describe, expect, it, vi, afterEach } from 'vitest';
import { appendMessage, sanitizeInput, sendMessage } from '../../public/chatbot.js';
import { initQuiz } from '../../public/quiz.js';
import { renderAadhaarStep, renderPreFilledForm } from '../../public/voterid.js';

afterEach(() => {
  vi.useRealTimers();
  document.body.innerHTML = '';
  localStorage.clear();
});

describe('Safe browser rendering', () => {
  it('renders markup literally in both user and AI messages', () => {
    document.body.innerHTML = '<div id="chat-messages"></div>';
    const text = '<img src=x onerror="unsafe()">';
    appendMessage('user', sanitizeInput(text));
    appendMessage('ai', text);
    const messages = [...document.querySelectorAll('.message')];
    expect(messages.map(m => m.textContent)).toEqual([text, text]);
    expect(document.querySelector('img')).toBeNull();
  });
  it('blocks a filled honeypot before rendering or fetching', async () => {
    document.body.innerHTML = '<div id="chat-messages"></div><input id="chat-honeypot" value="bot">';
    await sendMessage('Synthetic message');
    expect(document.querySelector('.message.user')).toBeNull();
  });
  it('supports quiz interaction without inline event attributes', async () => {
    vi.useFakeTimers();
    document.body.innerHTML = '<div id="tab-quiz"></div>';
    window.getCached = async () => [{ question: 'Choose the correct answer.', options: ['Yes', 'No'], correctIndex: 0, explanation: 'Yes.' }];
    await initQuiz();
    document.querySelector('[data-action=start-quiz]').click();
    expect(document.querySelector('.quiz-opt').getAttribute('onclick')).toBeNull();
    document.querySelector('.quiz-opt').click();
    expect(document.querySelector('.quiz-explanation').textContent).toContain('Correct!');
  });
  it('accepts only a fictional demo number and completes without collecting contact data', () => {
    vi.useFakeTimers();
    document.body.innerHTML = '<div id="voter-id-flow"></div>';
    renderAadhaarStep();
    document.querySelector('#aadhaar-input').value = '111111111111';
    document.querySelector('#demo-verify').click();
    expect(document.querySelector('#aadhaar-error').classList.contains('hidden')).toBe(false);
    document.querySelector('#aadhaar-input').value = '000000000000';
    document.querySelector('#demo-verify').click();
    vi.advanceTimersByTime(3000);
    expect(document.querySelector('#voter-reg-form')).not.toBeNull();
    expect(document.querySelector('input[type=tel]').readOnly).toBe(true);
    expect(document.querySelector('input[type=email]').readOnly).toBe(true);
    document.querySelector('#voter-reg-form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    expect(document.querySelector('#voter-id-flow').textContent).toContain('No official application was submitted.');
  });
  it('does not inject the stored region into the mock form markup', () => {
    document.body.innerHTML = '<div id="voter-id-flow"></div>';
    localStorage.setItem('userRegion', '"><img src=x>');
    renderPreFilledForm();
    expect(document.querySelector('#demo-region').value).toBe('"><img src=x>');
    expect(document.querySelector('img')).toBeNull();
  });
});
