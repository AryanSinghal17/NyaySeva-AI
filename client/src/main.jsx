import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import Account from './context/Account.jsx';
import './styles/base.css';
import './styles/workspace.css';
import './styles/chat.css';
import './styles/responsive.css';

createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <Account>
      <App />
    </Account>
  </BrowserRouter>
);
