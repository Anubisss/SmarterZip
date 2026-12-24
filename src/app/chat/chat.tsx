'use client';

import React, { FC, useState } from 'react';
import { LuMessageCircle } from 'react-icons/lu';

import { useAgent } from '../apiHooks/agent';
import ChatPanel from './chatPanel';

const getDefaultUrl = (port: number): string =>
  `${window.location.protocol}//${window.location.hostname}:${port}`;

const Chat: FC = () => {
  const { data } = useAgent();
  const [isOpen, setIsOpen] = useState(false);
  // It stays connected after closing, so a pending answer isn't lost.
  const [wasOpened, setWasOpened] = useState(false);

  if (!data?.port) {
    return null;
  }

  const handleOpen = () => {
    setIsOpen(true);
    setWasOpened(true);
  };

  return (
    <>
      {!isOpen && (
        <button
          type="button"
          onClick={handleOpen}
          className="fixed bottom-4 right-4 z-10 rounded-full bg-blue-500 p-4 text-2xl text-white shadow-lg hover:bg-blue-600 dark:bg-blue-800 dark:text-gray-300 dark:hover:bg-blue-700"
          aria-label="Open assistant"
        >
          <LuMessageCircle />
        </button>
      )}
      {wasOpened && (
        <ChatPanel
          url={data.url ?? getDefaultUrl(data.port)}
          isOpen={isOpen}
          onClose={() => setIsOpen(false)}
        />
      )}
    </>
  );
};

export default Chat;
