
import Home from './components/Home.jsx';
import Count_text from './components/count_text.jsx';
import Weather from './components/weather.jsx';
import Tic_Tac_Toe from './components/tic_tac_toe.jsx';
import DocumentImageTools from './components/IdPhotoCropper.jsx'; // Updated import
import ExchangeRate from './components/ExchangeRate.jsx';
import Calculator from './components/Calculator.jsx';
import BingoGenerator from './components/BingoGenerator.jsx';
import SudokuGame from './components/SudokuGame.jsx';
import RubiksCubeSolver from './components/RubiksCubeSolver.jsx';

export const pageRoutes = [
  {
    path: '/count_text',
    name: '字數計算和繁簡轉換',
    title: '字數計算和繁簡轉換',
    element: <Count_text />,
  },
  {
    path: '/exchange_rate',
    name: '匯率計算',
    title: '匯率計算',
    element: <ExchangeRate />,
  },
  {
    path: '/weather',
    name: '天氣',
    title: '天氣',
    element: <Weather />,
  },
  {
    path: '/bingo',
    name: 'Bingo產生器',
    title: 'Bingo產生器',
    element: <BingoGenerator />,
  },
  {
    path: '/sudoku',
    name: '數獨遊戲',
    title: '數獨遊戲',
    element: <SudokuGame />,
  },
  {
    path: '/rubiks-cube',
    name: '魔方還原',
    title: '兒童版 3x3 魔術方塊還原器',
    element: <RubiksCubeSolver />,
  },
  {
    path: '/calculator',
    name: '計算器',
    title: '計算器',
    element: <Calculator />,
  },
  {
    path: '/tic_tac_toe',
    name: '井字遊戲',
    title: '井字遊戲',
    element: <Tic_Tac_Toe />,
  },
  {
    path: '/document-image-tools', // Updated path
    name: '文件圖片處理工具', // Updated name
    title: '文件圖片處理工具', // Updated title
    element: <DocumentImageTools />,
  },
  {
    path: '/',
    name: '回到首頁',
    title: '綜合頁面',
    element: <Home />,
    index: true,
  },
];
