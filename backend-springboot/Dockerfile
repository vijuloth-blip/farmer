FROM maven:3.9.9-eclipse-temurin-21 AS build
WORKDIR /app
COPY pom.xml .
COPY src ./src
RUN mvn -B -ntp -DskipTests package

FROM eclipse-temurin:21-jre
WORKDIR /app
COPY --from=build /app/target/smart-krishi-backend-*.jar app.jar
ENV SPRING_PROFILES_ACTIVE=prod SEED_DEMO_DATA=false
EXPOSE 10000
ENTRYPOINT ["java", "-jar", "app.jar"]
