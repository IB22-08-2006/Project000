# Project000

# Interactive Fiction

## Setup
Requirements: Node.js and npm.

`git clone https://github.com/IB22-08-2006/Project000.git`
`cd Project000`
`npm install`
`npx prisma generate`
`npx prisma migrate deploy`
`npm run dev`

The server runs at http://localhost:3000
API health check: http://localhost:3000/api/health

## Design decisions
 
- The application has two connected experiences: an Editor for creating
  branching stories and a Player for reading them.
- The frontend uses vanilla JavaScript and hash-based navigation.
- The backend uses Express and separates Story/Scene HTTP controllers
  from their service-layer business logic.
- Prisma provides database access and SQLite stores the project data.
- A Story is represented as a directed graph: Scenes are nodes and
  Choices are directed edges.
- Publishing validates the graph before setting published=true.
- Playthrough stores the current Scene so the server validates each move.
- The database schema is defined in backend/prisma/schema.prisma;
  migrations are stored in backend/prisma/migrations.


## Tests
 
Run the test suite from the repository root:
 
    npm test
 
The automated unit tests cover ID parsing, Story/Scene input validation,
and graph validation. API behaviour is also checked using the manual
acceptance scenarios documented below.
 
Only list integration tests here after they have actually been added
and run.


## Who did what

## Level reached

## Known issues