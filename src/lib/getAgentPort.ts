const DEFAULT_PORT = 6614;

const getAgentPort = (): number => Number(process.env.AGENT_PORT) || DEFAULT_PORT;

export default getAgentPort;
