"use client";

const Loader = () => {
  return (
    <div className="spinner-container">
      <div className="spinner">
        <div className="loading-text"></div>
      </div>
      <style>{`
        /* Container for centering the loader */
        .spinner-container {
          display: flex;
          align-items: center;
          justify-content: center;
          height: 10px;
        }

        .spinner {
          position: relative;
          width: 4px;
          height: 4px;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .spinner::before,
        .spinner::after {
          border: 6.7px solid #EB5B00; /* Golden color */
          border-radius: 50%;
          position: absolute;
          content: '';
          display: block;
        }

        .spinner::before {
          width: 33.6px;
          height: 33.6px;
          border-color: #474bff; /* Blue color for inner circle */
          border-bottom-color: transparent;
          border-left-color: transparent;
          animation: spinner-rotation 0.75s infinite linear reverse, glow-move 0.75s infinite linear;
        }

        .spinner::after {
          animation: spinner-rotation 0.5s infinite linear, glow-move 0.5s infinite linear;
          height: 56px;
          width: 56px;
          border-right-color: transparent;
          border-top-color: transparent;
        }

        .loading-text {
          position: absolute;
          font-size: 14px;
          color: black; /* Adjust the color as needed */
          text-align: center;
        }

        @keyframes spinner-rotation {
          to {
            transform: rotate(360deg);
          }
        }

        @keyframes glow-move {
          0% {
            box-shadow: 0 0 10px rgba(255, 255, 255, 0.5);
          }
          50% {
            box-shadow: 0 0 20px rgba(255, 255, 255, 0.8);
          }
          100% {
            box-shadow: 0 0 10px rgba(255, 255, 255, 0.5);
          }
        }
      `}</style>
    </div>
  );
};

export default Loader;