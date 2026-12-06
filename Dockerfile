FROM maven:3.9-eclipse-temurin-17 AS build
WORKDIR /build
COPY pom.xml .
COPY src ./src
RUN mvn -B -ntp package

FROM eclipse-temurin:17-jre
WORKDIR /app
COPY --from=build /build/target/mission-control-1.0.0.jar ./app.jar
ENV SERVER_ADDRESS=0.0.0.0
EXPOSE 10000
USER 10001
ENTRYPOINT ["java", "-jar", "/app/app.jar", "--server.port=${PORT:10000}"]
