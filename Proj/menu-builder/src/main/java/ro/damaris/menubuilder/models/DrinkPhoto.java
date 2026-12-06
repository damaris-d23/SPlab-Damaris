package ro.damaris.menubuilder.models;

import jakarta.persistence.Entity;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import ro.damaris.menubuilder.visitors.MenuVisitor;

import java.util.concurrent.TimeUnit;

@Entity
@Getter
@Setter
@NoArgsConstructor
public class DrinkPhoto extends BaseElement {

    private String imageUrl;

    public DrinkPhoto(String imageUrl) {
        this.imageUrl = imageUrl;
        loadFromSource();
    }

    private void loadFromSource() {
        System.out.println("[DrinkPhoto] Încărcare imagine reală din: " + imageUrl + " ...");
        try {
            TimeUnit.MILLISECONDS.sleep(500);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
        System.out.println("[DrinkPhoto] Imagine încărcată cu succes: " + imageUrl);
    }

    @Override
    public void print(String indent) {
        System.out.println(indent + "DrinkPhoto: " + imageUrl);
    }

    @Override
    public void accept(MenuVisitor visitor) {
        visitor.visit(this);
    }
}
