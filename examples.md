# Example Docker Compose configurations for use with the Coolify MCP Server

## Basic Node.js + PostgreSQL Application

```yaml
version: '3.8'

services:
  app:
    build: .
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=production
      - DATABASE_URL=postgresql://webapp_user:secure_password_123@db:5432/webapp_db
    depends_on:
      - db
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:3000/health"]
      interval: 30s
      timeout: 10s
      retries: 3

  db:
    image: postgres:15-alpine
    environment:
      - POSTGRES_DB=webapp_db
      - POSTGRES_USER=webapp_user
      - POSTGRES_PASSWORD=secure_password_123
    volumes:
      - postgres_data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U webapp_user -d webapp_db"]
      interval: 30s
      timeout: 10s
      retries: 3

volumes:
  postgres_data:
```

## Next.js Application with Redis

```yaml
version: '3.8'

services:
  nextjs:
    build: .
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=production
      - REDIS_URL=redis://redis:6379
      - DATABASE_URL=postgresql://user:password@db:5432/nextjs_db
    depends_on:
      - db
      - redis

  db:
    image: postgres:15-alpine
    environment:
      - POSTGRES_DB=nextjs_db
      - POSTGRES_USER=user
      - POSTGRES_PASSWORD=password
    volumes:
      - postgres_data:/var/lib/postgresql/data

  redis:
    image: redis:7-alpine
    volumes:
      - redis_data:/data

volumes:
  postgres_data:
  redis_data:
```

## Express.js API with MongoDB

```yaml
version: '3.8'

services:
  api:
    build: .
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=production
      - MONGODB_URI=mongodb://mongo:27017/myapp
    depends_on:
      - mongo

  mongo:
    image: mongo:6
    volumes:
      - mongo_data:/data/db
    environment:
      - MONGO_INITDB_ROOT_USERNAME=admin
      - MONGO_INITDB_ROOT_PASSWORD=password

volumes:
  mongo_data:
```

## React + Node.js + PostgreSQL (Full Stack)

```yaml
version: '3.8'

services:
  frontend:
    build:
      context: ./frontend
      dockerfile: Dockerfile
    ports:
      - "80:80"
    depends_on:
      - backend

  backend:
    build:
      context: ./backend
      dockerfile: Dockerfile
    ports:
      - "3001:3001"
    environment:
      - NODE_ENV=production
      - DATABASE_URL=postgresql://user:password@postgres:5432/fullstack_db
      - JWT_SECRET=your-secret-key
    depends_on:
      - postgres

  postgres:
    image: postgres:15-alpine
    environment:
      - POSTGRES_DB=fullstack_db
      - POSTGRES_USER=user
      - POSTGRES_PASSWORD=password
    volumes:
      - postgres_data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U user -d fullstack_db"]
      interval: 30s
      timeout: 10s
      retries: 3

volumes:
  postgres_data:
```

## Notes for Coolify Deployment

1. **Health Checks**: Include health checks for better service monitoring in Coolify
2. **Environment Variables**: Use environment variables for configuration
3. **Volumes**: Define volumes for persistent data
4. **Dependencies**: Use `depends_on` to ensure proper startup order
5. **Ports**: Expose necessary ports for your application
6. **Database Connection**: When using the MCP server's database creation tool, you can reference the database by its UUID as the hostname

## Using with the MCP Server

When using these examples with the Coolify MCP server:

1. Copy the desired docker-compose.yml content
2. Use the `deploy_full_stack` tool in Claude
3. Provide the docker-compose content as the `docker_compose_content` parameter
4. The MCP server will automatically:
   - Create a Coolify project
   - Provision a PostgreSQL database (if needed)
   - Deploy your Docker Compose service
   - Start the service

Example Claude prompt:
```
Claude, please deploy this full-stack application to Coolify:

[paste docker-compose.yml content here]

Use these settings:
- Project name: "my-awesome-app"
- Database name: "app_db"
- Database user: "app_user"
- Database password: "secure_password_123"
- Service name: "awesome-app-service"
- Server UUID: "your-server-uuid"
- Destination UUID: "your-destination-uuid"
```