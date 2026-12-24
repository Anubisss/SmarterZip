const DEFAULT_PORT = 6614;

// Used by both the agent and the web client.
const getAgentPort = (): number => Number(process.env.AGENT_PORT) || DEFAULT_PORT;

export default getAgentPort;
