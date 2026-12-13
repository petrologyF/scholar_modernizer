// Scholar Modernizer - Options Logic (Light Mode Edition)
const DEFAULTS = {
  citationFormat: 'BibTeX',
  hideRedundant: true
};

document.addEventListener('DOMContentLoaded', () => {
  const formatItems = document.querySelectorAll('.format-item');
  const radioInputs = document.querySelectorAll('input[name="citationFormat"]');
  const hideRedundantCb = document.getElementById('hide-redundant-cb');
  const saveBtn = document.getElementById('save-btn');
  const statusMsg = document.getElementById('status-msg');

  // フォーマットUIの更新
  function setFormatUI(format) {
    formatItems.forEach((item) => {
      const radio = item.querySelector('input[type="radio"]');
      if (radio && radio.value === format) {
        item.classList.add('selected');
        radio.checked = true;
      } else {
        item.classList.remove('selected');
      }
    });
  }

  // 設定のロード
  chrome.storage.sync.get(DEFAULTS, (settings) => {
    setFormatUI(settings.citationFormat || DEFAULTS.citationFormat);
    if (hideRedundantCb) {
      hideRedundantCb.checked = settings.hideRedundant !== undefined ? settings.hideRedundant : DEFAULTS.hideRedundant;
    }
  });

  // フォーマットラジオクリック
  radioInputs.forEach((radio) => {
    radio.addEventListener('change', (e) => {
      if (e.target.checked) {
        setFormatUI(e.target.value);
      }
    });
  });

  // 保存処理
  function saveSettings() {
    const selectedRadio = document.querySelector('input[name="citationFormat"]:checked');
    const citationFormat = selectedRadio ? selectedRadio.value : DEFAULTS.citationFormat;
    const hideRedundant = hideRedundantCb ? hideRedundantCb.checked : DEFAULTS.hideRedundant;

    const newSettings = {
      citationFormat: citationFormat,
      hideRedundant: hideRedundant
    };

    chrome.storage.sync.set(newSettings, () => {
      statusMsg.classList.add('show');
      setTimeout(() => {
        statusMsg.classList.remove('show');
      }, 1800);
    });
  }

  saveBtn.addEventListener('click', saveSettings);
});
