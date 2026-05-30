import { useState } from "react";
import Home from "./pages/Home";
import Calculator from "./pages/Calculator";

export default function App() {
  const [started, setStarted] = useState(false);
  return started
    ? <Calculator onHome={() => setStarted(false)} />
    : <Home onStart={() => setStarted(true)} />;
}
